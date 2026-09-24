import { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, TextStyle, StyleProp } from 'react-native';
import { colors } from '../theme';

export default function ExpandableText({
  text,
  numberOfLines = 3,
  style,
}: {
  text: string;
  numberOfLines?: number;
  style?: StyleProp<TextStyle>;
}) {
  const [expanded, setExpanded] = useState(false);
  const [isTruncated, setIsTruncated] = useState(false);
  const [measured, setMeasured] = useState(false);

  return (
    <View>
      {/* Hidden measurement pass: renders the full, unclamped text to learn
          its true line count. Zero height + hidden overflow means it takes
          no visible space, but still keeps the same width as the real
          text below it, so the measurement is accurate. Runs once. */}
      {!measured && (
        <Text
          style={[style, styles.hiddenMeasure]}
          onTextLayout={(e) => {
            setIsTruncated(e.nativeEvent.lines.length > numberOfLines);
            setMeasured(true);
          }}
        >
          {text}
        </Text>
      )}
      <Text style={style} numberOfLines={expanded ? undefined : numberOfLines}>
        {text}
      </Text>
      {isTruncated && (
        <TouchableOpacity onPress={() => setExpanded((v) => !v)}>
          <Text style={styles.toggle}>{expanded ? 'Show less' : '... more'}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  hiddenMeasure: { height: 0, overflow: 'hidden', opacity: 0 },
  toggle: { color: colors.textSecondary, fontSize: 13, fontWeight: '600', marginTop: 2 },
});
