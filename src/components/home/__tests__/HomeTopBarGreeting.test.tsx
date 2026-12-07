/** Home greeting line in the top bar (DES-MEETUP-ADDENDUM-greeting AD-14, AD-15; boards M1, M2, M4, M11). */
import React from 'react';
import { StyleSheet } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { pressableLabelled, pressables, render, texts } from '../../../test-utils/render';
import type { GreetingView } from '../../../hooks/useHomeGreeting';
import { dash } from '../../../theme/dashboardTheme';
import { colors } from '../../../theme/tokens';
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
const LONG = 'Mmmmm Wwwww Mmmmm Wwwww Mmmmm Wwwww Mmmmm Wwwww Mmmmm Wwwww';

describe('switch off (M1)', () => {
  it.each([[undefined], [{ mode: 'static' } as GreetingView]])('keeps today\'s prefix and name (%j)', greeting => {
    const root = bar(greeting);
    expect(texts(root)).toEqual(expect.arrayContaining(['Good to see you', 'Arun Kumar!']));
    expect(line(root)).toHaveLength(0);
  });
});

describe('switch on', () => {
  it('a tappable line is one button: ink text, 14/600/18, brand-blue trailing chevron, label = the text (M2, M11, v1.9)', () => {
    const onPress = jest.fn();
    const root = bar({ mode: 'line', text: 'Arun, Badminton at 7:30 PM today', tap: { kind: 'game', id: 'e-1' } }, onPress);
    expect(texts(root)).not.toContain('Good to see you');
    const button = pressableLabelled(root, 'Arun, Badminton at 7:30 PM today');
    button.props.onPress();
    expect(onPress).toHaveBeenCalledTimes(1);
    const style = StyleSheet.flatten(lineText(root).props.style);
    expect(style).toMatchObject({ fontSize: 14, fontWeight: '600', lineHeight: 18, color: colors.textPrimary });
    const chevron = line(root)[0].findAll(n => (n.type as unknown) === 'Text')[1];
    expect(StyleSheet.flatten(chevron.props.style).color).toBe(dash.brand);
    expect(texts(line(root)[0])).toEqual(['Arun, Badminton at 7:30 PM today', ' ›']);
    const block = StyleSheet.flatten(button.props.style({ pressed: false }));
    expect(block.minHeight).toBe(48);
    expect(StyleSheet.flatten(button.props.style({ pressed: true })).opacity).toBe(0.7);
  });

  it('a text-only line has no role, no chevron and ink colour (M4, M7)', () => {
    const root = bar({ mode: 'line', text: 'Happy Deepavali, Arun!', tap: null });
    expect(pressables(root).some(p => p.props.accessibilityLabel === 'Happy Deepavali, Arun!')).toBe(false);
    expect(texts(line(root)[0])).toEqual(['Happy Deepavali, Arun!']);
    expect(StyleSheet.flatten(lineText(root).props.style)).toMatchObject({ color: colors.textPrimary, fontSize: 14 });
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
    const root = bar({ mode: 'line', text: LONG, tap: null });
    expect(lineText(root).props.numberOfLines).toBeUndefined();
    expect(lineText(root).props.ellipsizeMode).toBeUndefined();
    expect(texts(line(root)[0])).toEqual([LONG]);
  });

  it('renders text as text only: markup stays literal', () => {
    const root = bar({ mode: 'line', text: '<b>Hi</b> **Ann** https://x.y', tap: null });
    expect(texts(line(root)[0])).toEqual(['<b>Hi</b> **Ann** https://x.y']);
  });
});
