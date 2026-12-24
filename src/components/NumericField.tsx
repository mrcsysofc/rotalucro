import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { Palette } from '../theme/theme';

interface NumericFieldProps {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  prefix?: string;
  suffix?: string;
  large?: boolean;
  helperText?: string;
  testID?: string;
}

export function NumericField({
  label,
  value,
  onChangeText,
  placeholder = '0',
  prefix,
  suffix,
  large = false,
  helperText,
  testID,
}: NumericFieldProps) {
  const [focused, setFocused] = useState(false);

  const handleChange = (raw: string) => {
    const sanitized = raw.replace(/[^0-9.,]/g, '');
    onChangeText(sanitized);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <View
        style={[
          styles.inputBox,
          large && styles.inputBoxLarge,
          focused && styles.inputBoxFocused,
        ]}>
        {prefix ? <Text style={[styles.affix, large && styles.affixLarge]}>{prefix}</Text> : null}
        <TextInput
          testID={testID}
          value={value}
          onChangeText={handleChange}
          placeholder={placeholder}
          placeholderTextColor={Palette.textMuted}
          keyboardType="decimal-pad"
          returnKeyType="done"
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={[styles.input, large && styles.inputLarge]}
        />
        {suffix ? <Text style={styles.suffix}>{suffix}</Text> : null}
      </View>
      {helperText ? <Text style={styles.helper}>{helperText}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    gap: 6,
  },
  label: {
    color: Palette.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.surfaceElevated,
    borderWidth: 1.5,
    borderColor: Palette.border,
    borderRadius: 14,
    paddingHorizontal: 14,
    minHeight: 50,
    gap: 8,
  },
  inputBoxLarge: {
    minHeight: 60,
    paddingHorizontal: 16,
  },
  inputBoxFocused: {
    borderColor: Palette.accent,
  },
  affix: {
    color: Palette.textSecondary,
    fontSize: 16,
    fontWeight: '700',
  },
  affixLarge: {
    fontSize: 20,
    color: Palette.accent,
  },
  input: {
    flex: 1,
    color: Palette.text,
    fontSize: 18,
    fontWeight: '700',
    paddingVertical: 10,
    minWidth: 0,
  },
  inputLarge: {
    fontSize: 26,
  },
  suffix: {
    color: Palette.textMuted,
    fontSize: 14,
    fontWeight: '600',
  },
  helper: {
    color: Palette.textMuted,
    fontSize: 12,
  },
});
