import { PageHeader, panel } from "@/components/admin/ui";
import { control, Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { requireRole } from "@/lib/auth";
import { REPORTS } from "@/lib/reports";

export default async function Page() {
  await requireRole("ADMIN");

  return (
    <main className="max-w-2xl space-y-8 p-4 sm:p-6">
      <PageHeader
        title="Reports"
        note="Download sales, payment and scan data"
      />

      <form
        action="/admin/reports/export"
        className={`${panel} space-y-6 p-6 sm:p-8`}
      >
        <label className="flex flex-col gap-2 text-sm font-medium">
          Report type
          <select name="type" className={control}>
            {Object.entries(REPORTS).map(([key, name]) => (
              <option key={key} value={key}>
                {name}
              </option>
            ))}
          </select>
        </label>

        <div className="grid gap-5 sm:grid-cols-2 [&_label]:flex [&_label]:flex-col [&_label]:gap-2">
          <Field label="From" name="from" type="date" required />
          <Field label="To" name="to" type="date" required />
        </div>

        <div className="flex flex-col gap-3 border-t pt-6 sm:flex-row">
          <Button type="submit" name="format" value="csv">
            Download CSV
          </Button>
          <Button type="submit" name="format" value="pdf" variant="outline">
            Download PDF
          </Button>
        </div>
      </form>
    </main>
  );
}
