import { ActionForm } from "@/components/action-form";
import { PageHeader } from "@/components/admin/ui";
import { Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { saveSettings } from "@/lib/actions/settings";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";

export default async function Page() {
  await requireRole("ADMIN");
  const s = await getDb().platformSettings.findFirst();
  return (
    <main className="max-w-2xl space-y-4 p-6">
      <PageHeader title="Settings" note="Fees, policies and platform details" />
      <ActionForm action={saveSettings} className="grid gap-4">
        <Field
          label="Platform name"
          name="platformName"
          required
          defaultValue={s?.platformName ?? "Ticketr"}
        />
        <Field
          label="Service fee (%)"
          name="feePercent"
          type="number"
          min={0}
          step="0.01"
          defaultValue={s?.feePercent.toString() ?? "0"}
        />
        <Field
          label="Fixed fee (KES)"
          name="feeFixed"
          type="number"
          min={0}
          step="0.01"
          defaultValue={s?.feeFixed.toString() ?? "0"}
        />
        <label className="flex gap-2 text-sm">
          <input
            type="checkbox"
            name="customerPaysFee"
            defaultChecked={s?.customerPaysFee ?? true}
          />
          Customer pays the fee (otherwise the organizer absorbs it)
        </label>
        <Field
          label="Support email"
          name="supportEmail"
          type="email"
          defaultValue={s?.supportEmail ?? ""}
        />
        <Field
          label="Terms of service"
          name="terms"
          area
          defaultValue={s?.terms ?? ""}
        />
        <Field
          label="Privacy policy"
          name="privacyPolicy"
          area
          defaultValue={s?.privacyPolicy ?? ""}
        />
        <Field
          label="Default refund policy"
          name="refundPolicy"
          area
          defaultValue={s?.refundPolicy ?? ""}
        />
        <Button type="submit">Save settings</Button>
      </ActionForm>
      <p className="text-sm text-muted-foreground">
        Currency is KES. Payment and email keys stay in your environment
        variables.
      </p>
    </main>
  );
}
