import React from 'react';
import { StyleSheet, View, Text, TextInput, TextInputProps, StyleProp, TextStyle } from 'react-native';
import { COLORS, SPACING, TYPOGRAPHY } from '../../constants/theme';

export interface AppInputProps extends TextInputProps {
  label?: string;
  error?: string;
  placeholder?: string;
  icon?: string;
  style?: StyleProp<TextStyle>;
}

export const AppInput: React.FC<AppInputProps> = ({ label, error, icon, style, ...props }) => {
  return (
    <View style={styles.container}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={[
        styles.inputWrapper,
        error ? styles.inputError : null,
        props.editable === false ? styles.inputDisabled : null
      ]}>
        {icon ? (
          <Text style={styles.iconText}>{icon}</Text>
        ) : null}
        <TextInput
          style={[styles.input, style]}
          placeholderTextColor={COLORS.textMuted}
          {...props}
        />
      </View>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: SPACING.md
  },
  label: {
    fontSize: 11,
    fontWeight: '500',
    color: '#475569',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 6
  },
  inputWrapper: {
    height: 48,
    backgroundColor: '#eff6ff', // Soft lavender/blue tint matching web login
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 15, // matching rounded-[15px]
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.md
  },
  inputDisabled: {
    backgroundColor: '#f1f5f9',
    opacity: 0.7
  },
  iconText: {
    marginRight: 10,
    fontSize: 16,
    color: COLORS.textMuted
  },
  input: {
    flex: 1,
    height: '100%',
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary
  },
  inputError: {
    borderColor: COLORS.error,
    backgroundColor: '#fef2f2'
  },
  errorText: {
    fontSize: TYPOGRAPHY.fontSize.xs,
    color: COLORS.error,
    marginTop: 4,
    fontWeight: '500'
  }
});
