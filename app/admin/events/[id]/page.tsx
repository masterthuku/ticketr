import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { EventForm } from "@/components/event-form";
import { control, Field, local } from "@/components/field";
import { Button } from "@/components/ui/button";
import {
  changeStatus,
  saveTicketType,
  uploadImage,
} from "@/lib/actions/events";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { Badge, PageHeader, panel } from "@/components/admin/ui";
import Image from "next/image";
import { deleteEvent, deleteImage } from "@/lib/actions/cleanup";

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
    <main className="max-w-4xl space-y-8 p-6">
      <PageHeader title={event.title} note="Edit details, tickets and images">
        <Badge status={event.status} />
      </PageHeader>

      <ActionForm
        action={changeStatus.bind(null, id)}
        className={`${panel} flex flex-wrap gap-2 p-4`}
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

      <section className={`${panel} p-5`}>
        <EventForm event={event} categories={categories} />
      </section>

      <h2 className="text-2xl font-semibold">Ticket types</h2>
      {[...event.ticketTypes, null].map((t) => (
        <ActionForm
          key={t?.id ?? `new-${event.ticketTypes.length}`}
          action={saveTicketType.bind(null, id, t?.id ?? null)}
          className="grid gap-3 rounded-xl border bg-card p-4 sm:grid-cols-3"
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
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              name="active"
              defaultChecked={t?.active ?? true}
            />{" "}
            On sale
          </label>
          <Button type="submit">
            {t ? `Save (${t.sold} sold)` : "Add ticket type"}
          </Button>
        </ActionForm>
      ))}

      <h2 className="text-2xl font-semibold">Images ({event.images.length})</h2>
      <ActionForm
        action={uploadImage.bind(null, id)}
        className="flex flex-wrap items-center gap-3"
      >
        <input
          type="file"
          name="image"
          accept="image/jpeg,image/png"
          required
          aria-label="Image"
        />
        <label className="flex gap-2 text-sm">
          <input type="checkbox" name="isBanner" /> Use as banner
        </label>
        <Button type="submit" variant="outline">
          Upload
        </Button>
      </ActionForm>
      <div className="grid gap-4 sm:grid-cols-3">
        {event.images.map((i) => (
          <ActionForm
            key={i.id}
            action={deleteImage.bind(null, i.id)}
            className="space-y-2"
          >
            <div className="relative aspect-video overflow-hidden rounded-2xl">
              <Image
                src={i.url}
                alt=""
                fill
                unoptimized
                className="object-cover"
              />
            </div>
            <Button type="submit" size="sm" variant="outline">
              Delete image
            </Button>
          </ActionForm>
        ))}
      </div>

      <ActionForm
        action={deleteEvent.bind(null, id)}
        className="flex flex-wrap items-center gap-3 border-t pt-6"
      >
        <label className="flex gap-2 text-sm">
          <input type="checkbox" required /> Permanently delete this event
        </label>
        <Button type="submit" variant="outline">
          Delete event
        </Button>
      </ActionForm>
    </main>
  );
}
