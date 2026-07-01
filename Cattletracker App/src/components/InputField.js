import React, { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { colors, radii, spacing, typography } from '../theme';

/**
 * InputField
 *
 * Props:
 *  - label           : floating-above-field label (per DESIGN.md).
 *  - leftIconName    : Ionicons name for a leading icon (e.g. "mail-outline").
 *  - rightSlot       : custom element rendered on the right (e.g. "Forgot?" link).
 *  - secureTextEntry : shows an eye-toggle to reveal/hide.
 *  - error           : red validation message rendered below the field.
 *  - multiline       : expands to a multi-line textarea with 8px radius still.
 *  - required        : appends a red asterisk to the label.
 */
export default function InputField({
  label,
  value,
  onChangeText,
  placeholder,
  leftIconName,
  rightSlot,
  secureTextEntry = false,
  multiline = false,
  numberOfLines = 4,
  error,
  required = false,
  labelAction, // { text, onPress }
  editable = true,
  keyboardType,
  autoCapitalize,
  style,
  ...rest
}) {
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(secureTextEntry);

  const borderColor = error
    ? colors.danger
    : focused
    ? colors.borderFocused
    : colors.border;

  return (
    <View style={[styles.wrapper, style]}>
      {(label || labelAction) && (
        <View style={styles.labelRow}>
          {label ? (
            <Text style={[typography.inputLabel, styles.label]}>
              {label}
              {required ? <Text style={styles.required}> *</Text> : null}
            </Text>
          ) : (
            <View />
          )}
          {labelAction ? (
            <Pressable onPress={labelAction.onPress} hitSlop={8}>
              <Text style={[typography.bodyMd, styles.labelAction]}>
                {labelAction.text}
              </Text>
            </Pressable>
          ) : null}
        </View>
      )}

      <View
        style={[
          styles.field,
          { borderColor },
          multiline && styles.fieldMultiline,
          !editable && styles.fieldDisabled,
        ]}
      >
        {leftIconName ? (
          <Ionicons
            name={leftIconName}
            size={20}
            color={colors.textMuted}
            style={styles.leftIcon}
          />
        ) : null}

        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.textMuted}
          onFocus={(e) => {
            setFocused(true);
            if (rest.onFocus) rest.onFocus(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            if (rest.onBlur) rest.onBlur(e);
          }}
          secureTextEntry={hidden}
          editable={editable}
          multiline={multiline}
          numberOfLines={multiline ? numberOfLines : 1}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          style={[
            styles.input,
            typography.inputValue,
            multiline && styles.inputMultiline,
          ]}
          {...rest}
        />

        {secureTextEntry ? (
          <Pressable
            onPress={() => setHidden((h) => !h)}
            hitSlop={8}
            style={styles.rightIcon}
          >
            <Ionicons
              name={hidden ? 'eye-outline' : 'eye-off-outline'}
              size={20}
              color={colors.textSecondary}
            />
          </Pressable>
        ) : null}

        {!secureTextEntry && rightSlot ? (
          <View style={styles.rightIcon}>{rightSlot}</View>
        ) : null}
      </View>

      {error ? (
        <Text style={[typography.labelSm, styles.errorText]}>{error}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignSelf: 'stretch',
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  label: {
    color: colors.textPrimary,
  },
  required: {
    color: colors.danger,
    fontWeight: '700',
  },
  labelAction: {
    color: colors.primary,
    fontWeight: '600',
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceContainerLow,
    borderRadius: radii.default, // Inputs = 8px per DESIGN.md.
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    minHeight: 48,
  },
  fieldMultiline: {
    alignItems: 'flex-start',
    paddingVertical: spacing.sm + 4,
    minHeight: 96,
  },
  fieldDisabled: {
    backgroundColor: colors.surfaceContainerLow,
  },
  leftIcon: {
    marginRight: spacing.sm,
  },
  rightIcon: {
    marginLeft: spacing.sm,
  },
  input: {
    flex: 1,
    color: colors.textPrimary,
    paddingVertical: spacing.sm + 2,
  },
  inputMultiline: {
    textAlignVertical: 'top',
    paddingTop: 0,
  },
  errorText: {
    color: colors.danger,
    marginTop: spacing.xs,
  },
});
