"use client";
import { ComboBox } from "@/components/ui/combo-box";
import { currencyOptionLabel } from "@/lib/currency-display";
import { useState } from "react";
import { preferencesSchema } from "@/lib/settings/validation";
import type { ProfileData } from "./profile-tab";
import { useDisplayPreferences } from "./display-preferences";
import {
  settingsApi,
  useSettingsMutation,
  useSettingsResource,
  ResourceState,
  SettingsForm,
  SettingsField,
  settingsPanel,
  settingsInput,
  useSettingsText,
} from "./ui";
export function PreferencesTab() {
  const resource = useSettingsResource<ProfileData>("/api/settings/preferences");
  return resource.data ? (
    <PreferencesForm initial={resource.data} />
  ) : (
    <ResourceState error={resource.error} retry={resource.reload} />
  );
}
function PreferencesForm({ initial }: { initial: ProfileData }) {
  const t = useSettingsText(),
    mutation = useSettingsMutation(),
    display = useDisplayPreferences();
  const [value, setValue] = useState({
    currency: initial.currency,
    language: initial.language,
    theme: initial.theme,
    timeZone: initial.timeZone,
    dateFormat: initial.dateFormat,
    firstDayOfWeek: initial.firstDayOfWeek,
  });
  const select = (key: keyof typeof value, label: string, options: [string, string][]) => (
    <SettingsField label={label}>
      <ComboBox
        value={value[key]}
        onChange={(e) =>
          setValue({
            ...value,
            [key]: key === "firstDayOfWeek" ? Number(e.target.value) : e.target.value,
          })
        }
        className={settingsInput}
      >
        {options.map(([v, l]) => (
          <option key={v} value={v} aria-label={["MMK", "THB", "USD"].includes(v) ? v : undefined}>
            {l}
          </option>
        ))}
      </ComboBox>
    </SettingsField>
  );
  const days =
    value.firstDayOfWeek === 0
      ? ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
      : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  return (
    <section className={settingsPanel}>
      <h2 className="mb-5 text-xl font-semibold">{t("Preferences", "နှစ်သက်ရာ ဆက်တင်")}</h2>
      <SettingsForm
        schema={preferencesSchema}
        value={value}
        busy={mutation.busy}
        onSave={(v) =>
          mutation.run(async () => {
            const saved = await settingsApi<ProfileData>("/api/settings/preferences", "PATCH", v);
            display.apply(saved);
          })
        }
      >
        <div className="grid gap-5 sm:grid-cols-2">
          {select("currency", t("Display currency", "ပြသမည့် ငွေကြေး"), [
            ["MMK", currencyOptionLabel("MMK")],
            ["USD", currencyOptionLabel("USD")],
            ["THB", currencyOptionLabel("THB")],
          ])}
          {select("language", t("Language", "ဘာသာစကား"), [
            ["my", "မြန်မာ"],
            ["en", "English"],
          ])}
          {select("theme", t("Theme", "အရောင်အသွင်အပြင်"), [
            ["SYSTEM", t("System", "စက်ဆက်တင်အတိုင်း")],
            ["LIGHT", t("Light", "အလင်း")],
            ["DARK", t("Dark", "အမှောင်")],
          ])}
          {select("dateFormat", t("Date format", "ရက်စွဲပုံစံ"), [
            ["yyyy-MM-dd", "YYYY-MM-DD"],
            ["dd/MM/yyyy", "DD/MM/YYYY"],
            ["MM/dd/yyyy", "MM/DD/YYYY"],
          ])}
          {select("firstDayOfWeek", t("First day of week", "တစ်ပတ်၏ ပထမနေ့"), [
            ["0", t("Sunday", "တနင်္ဂနွေ")],
            ["1", t("Monday", "တနင်္လာ")],
          ])}
          <SettingsField label={t("IANA timezone", "Timezone")}>
            <input
              value={value.timeZone}
              onChange={(e) => setValue({ ...value, timeZone: e.target.value })}
              className={settingsInput}
            />
          </SettingsField>
        </div>
        <p className="text-sm leading-relaxed text-slate-500">
          {t(
            "Changing currency does not convert balances. Existing recurring rules keep their own timezone; existing budget periods keep their original dates.",
            "ငွေကြေးပြောင်းခြင်းသည် လက်ကျန်ငွေကို ငွေလဲနှုန်းဖြင့် မပြောင်းပါ။ ရှိပြီးသော ပုံမှန်ငွေစာရင်းများ၏ timezone နှင့် ဘတ်ဂျက်ကာလများ၏ ရက်စွဲများကို ဆက်ထိန်းထားပါသည်။",
          )}
        </p>
        <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950">
          <p className="mb-2 text-xs text-slate-500">{t("Week preview", "အပတ်အစီအစဉ် နမူနာ")}</p>
          <div className="grid grid-cols-7 gap-2 text-center text-xs">
            {days.map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>
        </div>
      </SettingsForm>
    </section>
  );
}
