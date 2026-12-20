import { getCalendars } from "expo-localization";
import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { Avatar } from "@/components/avatar";
import { DateInput, SelectField } from "@/components/pickers";
import { useToast } from "@/components/toast";
import { Banner, Button, Card, FieldLabel, Input, Screen, SectionTitle, Segmented, Txt } from "@/components/ui";
import { authApi, currenciesApi, errorMessage, userProfilesApi, usersApi, userSettingsApi } from "@/lib/api";
import type { UploadFile } from "@/lib/api/client";
import { confirm } from "@/lib/confirm";
import { localDateKey } from "@/lib/dates";
import { pickImage } from "@/lib/pick-image";
import { refreshQueries, useQuery } from "@/lib/query";
import { useSession, useUser } from "@/lib/session";
import { useTheme } from "@/lib/theme";

export default function ProfileScreen() {
  const user = useUser();
  const { setUser, signOut } = useSession();
  const { name: themeName, setTheme } = useTheme();
  const toast = useToast();
  const currencies = useQuery("currencies", currenciesApi.list);
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [phone, setPhone] = useState(user.profile?.phone_number ?? "");
  const [birthDate, setBirthDate] = useState(user.profile?.date_of_birth?.slice(0, 10) ?? "");
  const [gender, setGender] = useState(user.profile?.gender ?? "");
  const [password, setPassword] = useState("");
  const [photo, setPhoto] = useState<UploadFile | null>(null);
  const [currencyId, setCurrencyId] = useState<number | null>(user.settings?.default_currency_id ?? null);
  const [language, setLanguage] = useState(user.settings?.language ?? "en");
  const [timezone, setTimezone] = useState(user.settings?.timezone ?? getCalendars()[0]?.timeZone ?? "Asia/Phnom_Penh");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    if (!name.trim() || !email.trim()) {
      setError("Your name and email are needed.");
      return;
    }
    if (password && password.length < 8) {
      setError("The new password needs at least 8 characters.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await usersApi.update(user.id, { name: name.trim(), email: email.trim(), ...(password ? { password } : {}) });
      const details = { phone_number: phone.trim() || null, date_of_birth: birthDate || null, gender: gender.trim() || null };
      const profile = user.profile ? await userProfilesApi.update(user.profile.id, details) : await userProfilesApi.create({ user_id: user.id, ...details });
      if (photo) await userProfilesApi.uploadAvatar(profile.id, photo);
      if (currencyId) {
        const settings = { language: language.trim() || "en", default_currency_id: currencyId, theme: themeName, timezone: timezone.trim() };
        if (user.settings) await userSettingsApi.update(user.settings.id, settings);
        else await userSettingsApi.create({ user_id: user.id, ...settings });
      }
      setUser(await authApi.me());
      setPhoto(null);
      setPassword("");
      refreshQueries();
      toast({ text: "Your profile has been saved" });
    } catch (caught) {
      setError(errorMessage(caught, "Unable to save your account details."));
      // Part of it may be saved already; the next try has to know.
      const current = await authApi.me().catch(() => null);
      if (current) setUser(current);
    } finally {
      setSaving(false);
    }
  }

  function removePhoto() {
    if (photo) {
      setPhoto(null);
      return;
    }
    if (!user.profile) return;
    confirm("Remove your photo?", "Your initial is shown instead.", "Remove", () => {
      userProfilesApi
        .removeAvatar(user.profile!.id)
        .then(() => authApi.me())
        .then(setUser)
        .catch((caught: unknown) => setError(errorMessage(caught)));
    });
  }

  return (
    <Screen
      title="Profile"
      footer={
        <View style={{ gap: 10 }}>
          {error && <Banner text={error} />}
          <Button label="Save changes" busy={saving} onPress={() => void save()} />
        </View>
      }
    >
      <Card style={{ alignItems: "center", gap: 12 }}>
        <Avatar user={user} size={92} uri={photo?.uri} />
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Button label={photo || user.profile?.avatar ? "Change photo" : "Add photo"} icon="image-outline" kind="secondary" onPress={() => void pickImage("library", true).then((file) => file && setPhoto(file)).catch((caught: Error) => setError(caught.message))} />
          {(photo || user.profile?.avatar) && <Button label="Remove" kind="quiet" onPress={removePhoto} />}
        </View>
        {photo && <Txt size={13} color="muted">Save to keep this photo.</Txt>}
      </Card>

      <SectionTitle title="Personal details" />
      <FieldLabel label="Full name" required>
        <Input value={name} onChangeText={setName} accessibilityLabel="Full name" autoComplete="name" />
      </FieldLabel>
      <FieldLabel label="Email" required>
        <Input value={email} onChangeText={setEmail} accessibilityLabel="Email" autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" />
      </FieldLabel>
      <FieldLabel label="Phone number">
        <Input value={phone} onChangeText={setPhone} accessibilityLabel="Phone number" keyboardType="phone-pad" placeholder="e.g. +855 12 345 678" />
      </FieldLabel>
      <FieldLabel label="Date of birth">
        <DateInput label="Date of birth" value={birthDate} max={localDateKey()} onChange={setBirthDate} />
      </FieldLabel>
      <FieldLabel label="Gender">
        <Input value={gender} onChangeText={setGender} accessibilityLabel="Gender" placeholder="e.g. Prefer not to say" />
      </FieldLabel>
      <FieldLabel label="New password">
        <Input value={password} onChangeText={setPassword} accessibilityLabel="New password" secureTextEntry autoComplete="new-password" placeholder="Leave empty to keep the current one" />
      </FieldLabel>

      <SectionTitle title="Preferences" />
      <FieldLabel label="Appearance" required>
        <Segmented value={themeName} onChange={setTheme} options={[{ value: "light", label: "Light" }, { value: "dark", label: "Dark" }]} />
      </FieldLabel>
      <FieldLabel label="Default currency" required hint="Reports and your main balance use this currency.">
        <SelectField label="Default currency" required value={currencyId} choices={currencies.data?.map((currency) => ({ value: currency.id, label: `${currency.code} — ${currency.name}` }))} onChange={(value) => setCurrencyId(Number(value))} />
      </FieldLabel>
      {currencies.data?.length === 0 && <Banner tone="warning" text="Add a currency before saving your preferences." action={{ label: "Add a currency", onPress: () => router.push({ pathname: "/records/[resource]", params: { resource: "currencies" } }) }} />}
      <FieldLabel label="Language" required>
        <Input value={language} onChangeText={setLanguage} maxLength={10} autoCapitalize="none" autoCorrect={false} accessibilityLabel="Language" placeholder="e.g. en" />
      </FieldLabel>
      <FieldLabel label="Time zone" required>
        <Input value={timezone} onChangeText={setTimezone} autoCapitalize="none" autoCorrect={false} accessibilityLabel="Time zone" placeholder="e.g. Asia/Phnom_Penh" />
      </FieldLabel>
      <Button label="Sign out" icon="log-out-outline" kind="danger" onPress={() => confirm("Sign out?", "You can sign in again at any time.", "Sign out", () => void signOut())} />
    </Screen>
  );
}
