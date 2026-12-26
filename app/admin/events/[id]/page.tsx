import Image from "next/image";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { Badge, PageHeader, panel } from "@/components/admin/ui";
import { EventForm } from "@/components/event-form";
import { control, Field, local } from "@/components/field";
import { Button } from "@/components/ui/button";
import { deleteEvent, deleteImage } from "@/lib/actions/cleanup";
import {
  changeStatus,
  saveTicketType,
  uploadImage,
} from "@/lib/actions/events";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireRole("ADMIN");
  const { id } = await params;
  const [event, categories] = await Promise.all([
    getDb().event.findUnique({
      where: { id },
      include: { ticketTypes: { orderBy: { createdAt: "asc" } }, images: true },
    }),
    getDb().eventCategory.findMany({ orderBy: { name: "asc" } }),
  ]);
  if (!event) notFound();

  return (
    <main className="max-w-4xl space-y-8 p-4 sm:p-6">
      <PageHeader title={event.title} note="Edit details, tickets and images">
        <Badge status={event.status} />
      </PageHeader>

      <ActionForm
        action={changeStatus.bind(null, id)}
        className={`${panel} flex flex-wrap gap-3 p-6`}
      >
        <select
          name="status"
          aria-label="New status"
          className={`${control} max-w-48`}
        >
          <option value="PUBLISHED">Publish</option>
          <option value="SCHEDULED">Schedule</option>
          <option value="DRAFT">Unpublish</option>
          <option value="CANCELLED">Cancel event (permanent)</option>
          <option value="ARCHIVED">Archive</option>
        </select>
        <input
          type="datetime-local"
          name="publishAt"
          aria-label="Publish time"
          className={`${control} max-w-56`}
        />
        <Button type="submit" variant="outline">
          Apply
        </Button>
      </ActionForm>

      <section className={`${panel} p-6 sm:p-8`}>
        <EventForm event={event} categories={categories} />
      </section>

      <section className="space-y-5">
        <h2 className="text-2xl font-semibold">Ticket types</h2>
        {[...event.ticketTypes, null].map((t) => (
          <ActionForm
            key={t?.id ?? `new-${event.ticketTypes.length}`}
            action={saveTicketType.bind(null, id, t?.id ?? null)}
            className={`${panel} grid gap-5 p-6 sm:grid-cols-3`}
          >
            <Field
              label="Name"
              name="name"
              required
              defaultValue={t?.name}
              placeholder="Regular, VIP, Early Bird"
            />
            <Field
              label="Price (KES)"
              name="price"
              required
              inputMode="decimal"
              defaultValue={t?.price.toString()}
            />
            <Field
              label="Total quantity"
              name="quantity"
              type="number"
              min={1}
              required
              defaultValue={t?.quantity}
            />
            <Field
              label="Max per order"
              name="maxPerOrder"
              type="number"
              min={1}
              required
              defaultValue={t?.maxPerOrder ?? 10}
            />
            <Field
              label="Sales start"
              name="salesStartAt"
              type="datetime-local"
              defaultValue={local(t?.salesStartAt)}
            />
            <Field
              label="Sales end"
              name="salesEndAt"
              type="datetime-local"
              defaultValue={local(t?.salesEndAt)}
            />
            <Field
              label="Description"
              name="description"
              defaultValue={t?.description ?? ""}
            />
            <label className="flex items-center gap-3 text-sm">
              <input
                type="checkbox"
                name="active"
                defaultChecked={t?.active ?? true}
                className="size-4 accent-primary"
              />
              On sale
            </label>
            <Button type="submit" className="self-end">
              {t ? `Save (${t.sold} sold)` : "Add ticket type"}
            </Button>
          </ActionForm>
        ))}
      </section>

      <section className={`${panel} space-y-6 p-6 sm:p-8`}>
        <div className="space-y-1">
          <h2 className="text-2xl font-semibold">
            Images ({event.images.length})
          </h2>
          <p className="text-sm text-muted-foreground">
            JPG or PNG, under 3 MB.
          </p>
        </div>

        <ActionForm
          action={uploadImage.bind(null, id)}
          className="flex flex-col gap-5 rounded-2xl border-2 border-dashed p-6"
        >
          <input
            type="file"
            name="image"
            accept="image/jpeg,image/png"
            required
            aria-label="Image"
            className="block w-full text-sm file:mr-4 file:rounded-full file:border-0 file:bg-muted file:px-4 file:py-2 file:font-semibold"
          />
          <div className="flex flex-wrap items-center justify-between gap-4">
            <label className="flex items-center gap-3 text-sm">
              <input
                type="checkbox"
                name="isBanner"
                className="size-4 accent-primary"
              />
              Use as banner
            </label>
            <Button type="submit">Upload image</Button>
          </div>
        </ActionForm>

        {event.images.length > 0 && (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {event.images.map((i) => (
              <ActionForm
                key={i.id}
                action={deleteImage.bind(null, i.id)}
                className="flex flex-col gap-4"
              >
                <div className="relative aspect-video overflow-hidden rounded-xl border">
                  <Image
                    src={i.url}
                    alt=""
                    fill
                    unoptimized
                    className="object-cover"
                  />
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm text-muted-foreground">
                    {i.isBanner ? "Banner" : "Gallery"}
                  </span>
                  <Button type="submit" size="sm" variant="outline">
                    Delete
                  </Button>
                </div>
              </ActionForm>
            ))}
          </div>
        )}
      </section>

      <ActionForm
        action={deleteEvent.bind(null, id)}
        className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-destructive/40 p-6"
      >
        <label className="flex items-center gap-3 text-sm">
          <input type="checkbox" required className="size-4" />
          Permanently delete this event
        </label>
        <Button type="submit" variant="outline" className="text-destructive">
          Delete event
        </Button>
      </ActionForm>
    </main>
  );
}
