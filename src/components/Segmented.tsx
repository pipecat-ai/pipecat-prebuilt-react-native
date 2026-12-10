import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../theme';

type Props<T extends string> = {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
};

/** A row of options, one of them selected, like iOS's segmented control. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: Props<T>) {
  const theme = useTheme();
  return (
    <View style={[styles.row, { backgroundColor: theme.surfaceRaised }]}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            style={[
              styles.option,
              selected && { backgroundColor: theme.surface },
            ]}
          >
            <Text
              style={[
                styles.label,
                { color: selected ? theme.text : theme.secondaryText },
              ]}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    borderRadius: 9,
    padding: 2,
  },
  option: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 7,
    borderRadius: 7,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
  },
});
