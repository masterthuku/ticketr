
import { ActionForm } from "@/components/action-form";
import { control, Field, local } from "@/components/field";
import { Button } from "@/components/ui/button";
import { saveEvent } from "@/lib/actions/events";
import { Event, EventCategory } from "@/lib/generated/prisma/client";

export function EventForm({ event, categories }: { event?: Event; categories: EventCategory[] }) {
  return (
    <ActionForm action={saveEvent.bind(null, event?.id ?? null)} className="grid gap-4 sm:grid-cols-2">
      <Field label="Title" name="title" required defaultValue={event?.title} />
      <label className="space-y-1 text-sm font-medium">
        <span>Category</span>
        <select name="categoryId" required defaultValue={event?.categoryId} className={control}>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </label>
      <Field label="Description" name="description" area required defaultValue={event?.description} />
      <Field label="Organizer" name="organizer" required defaultValue={event?.organizer} />
      <Field label="Venue" name="venue" required defaultValue={event?.venue} />
      <Field label="Address" name="address" required defaultValue={event?.address} />
      <Field label="City" name="city" required defaultValue={event?.city} />
      <Field label="Contact email" name="contactEmail" type="email" defaultValue={event?.contactEmail ?? ""} />
      <Field label="Starts" name="startsAt" type="datetime-local" required defaultValue={local(event?.startsAt)} />
      <Field label="Ends" name="endsAt" type="datetime-local" required defaultValue={local(event?.endsAt)} />
      <Field label="Sales open" name="salesOpenAt" type="datetime-local" required defaultValue={local(event?.salesOpenAt)} />
      <Field label="Sales close" name="salesCloseAt" type="datetime-local" required defaultValue={local(event?.salesCloseAt)} />
      <Field label="Max tickets per order" name="maxPerOrder" type="number" min={1} required defaultValue={event?.maxPerOrder ?? 10} />
      <Field label="Minimum age" name="minimumAge" type="number" min={0} defaultValue={event?.minimumAge ?? ""} />
      <Field label="Terms" name="terms" area defaultValue={event?.terms ?? ""} />
      <Field label="Refund policy" name="refundPolicy" area defaultValue={event?.refundPolicy ?? ""} />
      <Field label="Refund deadline" name="refundDeadline" type="datetime-local" defaultValue={local(event?.refundDeadline)} />
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="featured" defaultChecked={event?.featured} /> Featured
      </label>
      <Button type="submit">Save event</Button>
    </ActionForm>
  );
}