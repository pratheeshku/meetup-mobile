/**
 * Share the game or tournament status (DES-MEETUP-ADDENDUM-priority1-nov23 P1-06, amended by
 * DES-MEETUP-ADDENDUM-priority-changes-nov30 AD-4).
 *
 * Captures the Share status picture (`components/invite/StatusSharePicture`: name and schedule on top of the Invited
 * sheet's content for this viewer, full length; a plain View, never a ScrollView) with react-native-view-shot. The
 * message is the item's link from the existing share-link builder (`links/shareLinks`, `link_base_url` and
 * `app_links_enabled` from `GET /config/client`) in the label `mob.share_status.message_link`
 * ("{title}: tap to respond {link}"). No base link: the title alone. Then:
 * - Android: straight to WhatsApp (or WhatsApp Business) when installed, image and text together, else the system
 *   share sheet;
 * - iOS: the system share sheet, where WhatsApp is one of the targets.
 * A person who closes the sheet is not an error. The temporary file is left to the OS cache cleanup.
 * Nothing is logged except that a share failed.
 */
import { useCallback, useState } from 'react';
import type { RefObject } from 'react';
import { Platform } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import Share from 'react-native-share';

import { getClientConfig } from '../api/config';
import { useAuth } from '../auth/AuthContext';
import { useT } from '../labels/LabelsContext';
import { countLinkGenerated } from '../links/linkCounters';
import { buildShareLink, type ShareTarget } from '../links/shareLinks';

type Capturable = Parameters<typeof captureRef>[0];

export interface StatusShare {
  sharing: boolean;
  error: string | null;
  share: () => Promise<void>;
}

const WHATSAPP_PACKAGES: ReadonlyArray<{ pkg: string; social: string }> = [
  { pkg: 'com.whatsapp', social: Share.Social.WHATSAPP },
  { pkg: 'com.whatsapp.w4b', social: Share.Social.WHATSAPPBUSINESS },
];

function isDismissal(e: unknown): boolean {
  const message = (e as { message?: string } | null)?.message ?? '';
  return /did not share|user did not share|cancel/i.test(message);
}

async function installedWhatsApp(): Promise<string | null> {
  for (const candidate of WHATSAPP_PACKAGES) {
    try {
      const result = await Share.isPackageInstalled(candidate.pkg);
      if (result?.isInstalled) {
        return candidate.social;
      }
    } catch {
      // Not visible or not installed: try the next one.
    }
  }
  return null;
}

/** The signed-in user's id for the link's `ref`; blank without an auth provider. */
function useSharerId(): string {
  try {
    // Called unconditionally on every render; the try only absorbs the missing-provider throw.
    // eslint-disable-next-line react-hooks/rules-of-hooks
    const { user } = useAuth();
    return user?.id ?? '';
  } catch {
    return '';
  }
}

export function useStatusShare(target: RefObject<unknown>, title: string, linkTarget: ShareTarget | null): StatusShare {
  const t = useT();
  const userId = useSharerId();
  const [sharing, setSharing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const linkKind = linkTarget?.kind ?? null;
  const linkId = linkTarget ? (linkTarget.kind === 'game' ? linkTarget.eventId : linkTarget.tournamentId) : null;

  const share = useCallback(async () => {
    setError(null);
    setSharing(true);
    try {
      let config: Awaited<ReturnType<typeof getClientConfig>> | null = null;
      try {
        config = await getClientConfig();
      } catch {
        config = null;
      }
      const built =
        linkKind && linkId
          ? buildShareLink(
              config,
              linkKind === 'game' ? { kind: 'game', eventId: linkId } : { kind: 'tournament', tournamentId: linkId },
              userId,
            )
          : null;
      const uri = await captureRef(target as Capturable, { format: 'png', result: 'tmpfile' });
      const url = uri.startsWith('file://') ? uri : `file://${uri}`;
      const message = built
        ? t('mob.share_status.message_link', { title, link: built.url }).trim()
        : title;
      const social = Platform.OS === 'android' ? await installedWhatsApp() : null;
      if (social) {
        await Share.shareSingle({ social: social as never, url, type: 'image/png', message });
      } else {
        await Share.open({ url, type: 'image/png', message, title, failOnCancel: false });
      }
      if (built && linkKind) {
        countLinkGenerated(linkKind, built.form);
      }
    } catch (e) {
      if (!isDismissal(e)) {
        console.warn('[share-status] share failed');
        setError(t('mob.share_status.error'));
      }
    } finally {
      setSharing(false);
    }
  }, [target, title, t, linkKind, linkId, userId]);

  return { sharing, error, share };
}
