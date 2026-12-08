/** Home greeting line in the top bar (DES-MEETUP-ADDENDUM-greeting AD-14, AD-15, AD-25 v1.13; boards M1, M2, M4, M11). */
import React from 'react';
import { StyleSheet } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { pressableLabelled, pressables, render, texts } from '../../../test-utils/render';
import type { GreetingTap, GreetingView } from '../../../hooks/useHomeGreeting';
import { dash } from '../../../theme/dashboardTheme';
import { groupView } from '../../../theme/tokens';
import HomeTopBar from '../HomeTopBar';

const METRICS = {
  frame: { x: 0, y: 0, width: 360, height: 640 },
  insets: { top: 24, left: 0, right: 0, bottom: 0 },
};

function bar(greeting: GreetingView | undefined, onGreetingPress = jest.fn()) {
  return render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <HomeTopBar
        name="Arun Kumar"
        photoUrl={null}
        unreadCount={0}
        onHamburgerPress={jest.fn()}
        onBellPress={jest.fn()}
        onProfilePress={jest.fn()}
        sportOptions={[]}
        selectedSports={[]}
        onToggleSport={jest.fn()}
        greeting={greeting}
        onGreetingPress={onGreetingPress}
      />
    </SafeAreaProvider>,
  );
}

const line = (root: ReturnType<typeof bar>) =>
  root.findAll(n => typeof n.type === 'string' && n.props.testID === 'home-greeting-line');
const lineText = (root: ReturnType<typeof bar>) => line(root)[0].findAll(n => (n.type as unknown) === 'Text')[0];
const nested = (root: ReturnType<typeof bar>, testID: string) =>
  line(root)[0].findAll(n => (n.type as unknown) === 'Text' && n.props.testID === testID);
const server = (text: string, tap: GreetingTap | null = null): GreetingView =>
  ({ mode: 'line', text, tap, source: 'server' });
const fallback = (text: string): GreetingView => ({ mode: 'line', text, tap: null, source: 'fallback' });
const LONG = 'Mmmmm Wwwww Mmmmm Wwwww Mmmmm Wwwww Mmmmm Wwwww Mmmmm Wwwww';

describe('switch off (M1)', () => {
  it.each([[undefined], [{ mode: 'static' } as GreetingView]])('keeps today\'s prefix and name (%j)', greeting => {
    const root = bar(greeting);
    expect(texts(root)).toEqual(expect.arrayContaining(['Good to see you', 'Arun Kumar!']));
    expect(line(root)).toHaveLength(0);
  });
});

describe('switch on', () => {
  it('a tappable line is one button: navy text, 14/600/18, brand-blue trailing chevron, label = the text (M2, M11, v1.13)', () => {
    const onPress = jest.fn();
    const root = bar(server('Arun, Badminton at 7:30 PM today', { kind: 'game', id: 'e-1' }), onPress);
    expect(texts(root)).not.toContain('Good to see you');
    const button = pressableLabelled(root, 'Arun, Badminton at 7:30 PM today');
    button.props.onPress();
    expect(onPress).toHaveBeenCalledTimes(1);
    const style = StyleSheet.flatten(lineText(root).props.style);
    expect(style).toMatchObject({ fontSize: 14, fontWeight: '600', lineHeight: 18, color: groupView.navy });
    expect(groupView.navy).toBe('#0B2A5B');
    const chevron = line(root)[0].findAll(n => (n.type as unknown) === 'Text')[1];
    expect(StyleSheet.flatten(chevron.props.style).color).toBe(dash.brand);
    expect(texts(line(root)[0])).toEqual(['Arun, Badminton at 7:30 PM today', ' ›']);
    const block = StyleSheet.flatten(button.props.style({ pressed: false }));
    expect(block.minHeight).toBe(48);
    expect(StyleSheet.flatten(button.props.style({ pressed: true })).opacity).toBe(0.7);
  });

  it('a text-only line has no role, no chevron and navy colour (M4, M7)', () => {
    const root = bar(server('Happy Deepavali, Arun!'));
    expect(pressables(root).some(p => p.props.accessibilityLabel === 'Happy Deepavali, Arun!')).toBe(false);
    expect(texts(line(root)[0])).toEqual(['Happy Deepavali, Arun!']);
    expect(StyleSheet.flatten(lineText(root).props.style)).toMatchObject({ color: groupView.navy, fontSize: 14 });
    expect(lineText(root).props.accessibilityLabel).toBe('Happy Deepavali, Arun!');
  });

  it('holding (v1.9): the block keeps the 48 line height and shows nothing, no welcome, no button', () => {
    const root = bar({ mode: 'holding' });
    const hold = root.findAll(n => typeof n.type === 'string' && n.props.testID === 'home-greeting-hold');
    expect(hold).toHaveLength(1);
    expect(StyleSheet.flatten(hold[0].props.style).minHeight).toBe(48);
    expect(texts(hold[0])).toEqual([]);
    expect(texts(root)).not.toContain('Good to see you');
    expect(line(root)).toHaveLength(0);
  });

  it('never clamps or truncates the line (M10)', () => {
    const root = bar(server(LONG));
    expect(lineText(root).props.numberOfLines).toBeUndefined();
    expect(lineText(root).props.ellipsizeMode).toBeUndefined();
    expect(texts(line(root)[0])).toEqual([LONG]);
  });

  it('renders text as text only: HTML and links stay literal', () => {
    const root = bar(server('<b>Hi</b> https://x.y'));
    expect(texts(line(root)[0])).toEqual(['<b>Hi</b> https://x.y']);
  });
});

describe('styled spans on a server line (AD-25, v1.13)', () => {
  it('a tappable line: bold at the heaviest weight, accent in brand blue, navy elsewhere, arrow still brand blue', () => {
    const root = bar(server('Hello, **Badminton** at ==7:30 PM== today', { kind: 'game', id: 'e-1' }));
    const button = pressableLabelled(root, 'Hello, Badminton at 7:30 PM today');
    expect(button).toBeTruthy();
    // The outer Text holds the plain segments as strings; each span is a nested Text.
    expect(texts(line(root)[0])).toEqual(['Hello,  at  today', 'Badminton', '7:30 PM', ' ›']);
    expect(lineText(root).props.children.slice(0, 5)).toEqual(['Hello, ', expect.anything(), ' at ', expect.anything(), ' today']);
    const bold = nested(root, 'home-greeting-bold');
    const accent = nested(root, 'home-greeting-accent');
    expect(bold).toHaveLength(1);
    expect(accent).toHaveLength(1);
    expect(StyleSheet.flatten(bold[0].props.style)).toEqual({ fontWeight: '900' });
    expect(StyleSheet.flatten(accent[0].props.style)).toEqual({ color: dash.brand });
    expect(StyleSheet.flatten(lineText(root).props.style)).toMatchObject({ fontSize: 14, color: groupView.navy });
    const all = line(root)[0].findAll(n => (n.type as unknown) === 'Text');
    expect(StyleSheet.flatten(all[all.length - 1].props.style).color).toBe(dash.brand);
  });

  it('a text-only line keeps emoji, and the accessible name drops the markers', () => {
    const root = bar(server('Hi ⚽ **Wed** game'));
    expect(lineText(root).props.accessibilityLabel).toBe('Hi ⚽ Wed game');
    expect(nested(root, 'home-greeting-bold')).toHaveLength(1);
    expect(nested(root, 'home-greeting-accent')).toHaveLength(0);
  });

  it('a malformed line is drawn with every ** and == run removed and no styling', () => {
    const root = bar(server('a ***b*** ==c', { kind: 'create_game' }));
    expect(pressableLabelled(root, 'a b c')).toBeTruthy();
    expect(texts(line(root)[0])).toEqual(['a b c', ' ›']);
    expect(nested(root, 'home-greeting-bold')).toHaveLength(0);
    expect(nested(root, 'home-greeting-accent')).toHaveLength(0);
  });

  it('the local fallback is never parsed: markers stay literal and nothing is styled', () => {
    const root = bar(fallback('Good evening, **Ann** ==x=='));
    expect(texts(line(root)[0])).toEqual(['Good evening, **Ann** ==x==']);
    expect(lineText(root).props.accessibilityLabel).toBe('Good evening, **Ann** ==x==');
    expect(nested(root, 'home-greeting-bold')).toHaveLength(0);
    expect(nested(root, 'home-greeting-accent')).toHaveLength(0);
    expect(StyleSheet.flatten(lineText(root).props.style)).toMatchObject({ color: groupView.navy, fontWeight: '600' });
  });
});
