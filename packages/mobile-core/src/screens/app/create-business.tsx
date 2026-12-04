import { COUNTRY_OPTIONS, type AccountIntent } from '@makhzan/shared';
import { createBusinessSchema } from '@makhzan/validators';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller } from 'react-hook-form';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { FormTextField, useZodForm } from '../../components/forms';
import { Alert, AppText, Button, Card, Loading, Screen } from '../../components/ui';
import { useAuthMutation } from '../../features/auth/use-auth-mutation';
import { getAppConfig } from '../../config/app-config';
import { membershipsKey, useMemberships } from '../../features/auth/use-memberships';
import { api } from '../../lib/api';
import { useSessionStore } from '../../stores/session-store';
import { TOUCH_TARGET, theme } from '../../theme';

interface Values {
  legalName: string;
  businessType: AccountIntent;
  country: string;
  city: string;
  phone: string;
}

export default function CreateBusinessScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { role } = getAppConfig();
  const selectBusiness = useSessionStore((s) => s.selectBusiness);
  const memberships = useMemberships();
  const [picker, setPicker] = useState(false);
  const { control, handleSubmit } = useZodForm<Values>(createBusinessSchema, {
    legalName: '',
    businessType: role,
    country: '',
    city: '',
    phone: '',
  });
  const create = useAuthMutation<Values, { id: string }>((values, signal) =>
    api.businesses.create(createBusinessSchema.parse(values), { signal }),
  );
  const accept = useAuthMutation<string, unknown>((id, signal) =>
    api.businesses.acceptInvitation(id, { signal }),
  );

  if (memberships.isPending) return <Loading label="Loading" />;
  const invitations = (memberships.data ?? []).filter((m) => m.myMembershipStatus === 'INVITED');

  const done = async (businessId: string) => {
    selectBusiness(businessId);
    await queryClient.invalidateQueries({ queryKey: membershipsKey });
    router.replace('/(app)');
  };
  const onSubmit = handleSubmit(async (values) => {
    try {
      await done((await create.run(values)).id);
    } catch {
      // Shown from `create.error`.
    }
  });

  return (
    <Screen scroll>
      <AppText variant="title">Set up your business</AppText>
      <AppText muted>
        Makhzan works with businesses. This will be your {role === 'BUYER' ? 'buying' : 'selling'}{' '}
        business; you can belong to several and add more later.
      </AppText>

      {invitations.length > 0 ? (
        <Card>
          <AppText variant="heading">Invitations</AppText>
          {invitations.map((b) => (
            <View key={b.id} style={styles.invite}>
              <AppText style={{ flex: 1 }}>{b.legalName}</AppText>
              <Button
                title="Accept"
                onPress={() =>
                  void accept
                    .run(b.id)
                    .then(() => done(b.id))
                    .catch(() => undefined)
                }
                loading={accept.isPending}
              />
            </View>
          ))}
          <Alert tone="error" message={accept.error?.message} />
        </Card>
      ) : null}

      <FormTextField
        control={control}
        name="legalName"
        label="Legal business name"
        placeholder="e.g. Al-Noor Rice Mills (Pvt) Ltd"
        autoComplete="organization"
      />
      <Controller
        control={control}
        name="country"
        render={({ field, fieldState }) => (
          <View style={{ gap: theme.spacing.xs }}>
            <AppText variant="label">Country</AppText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Country"
              accessibilityValue={{ text: field.value || 'Not selected' }}
              onPress={() => setPicker(true)}
              style={[
                styles.picker,
                Boolean(fieldState.error) && { borderColor: theme.colors.danger },
              ]}
            >
              <AppText muted={!field.value}>
                {COUNTRY_OPTIONS.find((c) => c.code === field.value)?.name ?? 'Select a country'}
              </AppText>
            </Pressable>
            {fieldState.error ? (
              <AppText
                variant="caption"
                accessibilityRole="alert"
                style={{ color: theme.colors.danger }}
              >
                {fieldState.error.message}
              </AppText>
            ) : null}
            <Modal visible={picker} animationType="slide" onRequestClose={() => setPicker(false)}>
              <Screen>
                <AppText variant="heading">Select a country</AppText>
                <ScrollView>
                  {COUNTRY_OPTIONS.map((c) => (
                    <Pressable
                      key={c.code}
                      accessibilityRole="button"
                      onPress={() => {
                        field.onChange(c.code);
                        setPicker(false);
                      }}
                      style={styles.option}
                    >
                      <AppText style={c.code === field.value ? { fontWeight: '700' } : undefined}>
                        {c.name}
                      </AppText>
                    </Pressable>
                  ))}
                </ScrollView>
                <Button title="Cancel" variant="ghost" onPress={() => setPicker(false)} />
              </Screen>
            </Modal>
          </View>
        )}
      />
      <FormTextField
        control={control}
        name="city"
        label="City (optional)"
        placeholder="e.g. Lahore"
        autoComplete="postal-address-locality"
      />
      <FormTextField
        control={control}
        name="phone"
        label="Business phone (optional)"
        keyboardType="phone-pad"
        placeholder="+97144123456"
      />
      <Alert tone="error" message={create.error?.message} />
      <Button title="Create business" loading={create.isPending} onPress={() => void onSubmit()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  invite: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md },
  picker: {
    minHeight: TOUCH_TARGET,
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: theme.colors.border,
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.surface,
    paddingHorizontal: theme.spacing.lg,
  },
  option: {
    minHeight: TOUCH_TARGET,
    justifyContent: 'center',
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
});
