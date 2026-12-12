"use client";

import { useState } from "react";
import {
  INTERACTION_NOTES_MAX_LENGTH,
  INTERACTION_TYPE_LABELS,
  INTERACTION_TYPES,
  currentUtcDate,
} from "@/lib/interactions-constants";
import FieldError, { errorInputClasses, inputClasses } from "@/components/goals/FieldError";

export default function InteractionForm({
  initialInteraction = null,
  contacts = null,
  initialContactId = "",
  submitLabel,
  onSubmit,
  onCancel = null,
}) {
  const isEditing = Boolean(initialInteraction);
  const idPrefix = isEditing ? "edit-interaction" : "new-interaction";
  const showContactSelect = Array.isArray(contacts);
  const todayIso = currentUtcDate();
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  function validateLocally(values) {
    const errors = {};
    if (showContactSelect && !values.contactId) {
      errors.contactId = "Please select a contact.";
    }
    if (!values.type) errors.type = "Please choose an interaction type.";
    if (!values.date) errors.date = "Please enter the interaction date.";
    return errors;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const values = {
      type: String(formData.get("type") ?? "").trim(),
      date: String(formData.get("date") ?? "").trim(),
      notes: String(formData.get("notes") ?? "").trim(),
      contactId: showContactSelect
        ? String(formData.get("contactId") ?? "").trim()
        : "",
    };

    const localErrors = validateLocally(values);
    if (Object.keys(localErrors).length > 0) {
      setErrors(localErrors);
      return;
    }

    setErrors({});
    setIsSubmitting(true);
    let result;
    try {
      result = (await onSubmit(values)) ?? { ok: true, errors: {} };
    } catch {
      result = { ok: false, errors: {} };
    }
    setIsSubmitting(false);

    if (result.ok) {
      setErrors({});
      if (!isEditing) {
        form.reset();
      }
    } else {
      setErrors(result.errors ?? {});
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      {showContactSelect && (
        <div>
          <label
            htmlFor={`${idPrefix}-contact`}
            className="block text-sm font-semibold text-slate-900"
          >
            Contact <span aria-hidden="true">*</span>
            <span className="sr-only">(required)</span>
          </label>
          <select
            id={`${idPrefix}-contact`}
            name="contactId"
            defaultValue={initialContactId || (isEditing ? initialInteraction?.contactId ?? "" : "")}
            required
            aria-required="true"
            aria-invalid={errors.contactId ? "true" : undefined}
            aria-describedby={errors.contactId ? `${idPrefix}-contact-error` : undefined}
            className={errors.contactId ? errorInputClasses : inputClasses}
          >
            <option value="">Select a contact...</option>
            {contacts.map((contact) => (
              <option key={contact.id} value={contact.id}>
                {contact.name}
              </option>
            ))}
          </select>
          <FieldError id={`${idPrefix}-contact-error`} message={errors.contactId} />
        </div>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label
            htmlFor={`${idPrefix}-type`}
            className="block text-sm font-semibold text-slate-900"
          >
            Type <span aria-hidden="true">*</span>
            <span className="sr-only">(required)</span>
          </label>
          <select
            id={`${idPrefix}-type`}
            name="type"
            defaultValue={initialInteraction?.type ?? INTERACTION_TYPES[0]}
            required
            aria-required="true"
            aria-invalid={errors.type ? "true" : undefined}
            aria-describedby={errors.type ? `${idPrefix}-type-error` : undefined}
            className={errors.type ? errorInputClasses : inputClasses}
          >
            {INTERACTION_TYPES.map((type) => (
              <option key={type} value={type}>
                {INTERACTION_TYPE_LABELS[type]}
              </option>
            ))}
          </select>
          <FieldError id={`${idPrefix}-type-error`} message={errors.type} />
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-date`}
            className="block text-sm font-semibold text-slate-900"
          >
            Date <span aria-hidden="true">*</span>
            <span className="sr-only">(required)</span>
          </label>
          <input
            type="date"
            id={`${idPrefix}-date`}
            name="date"
            defaultValue={initialInteraction?.date ?? ""}
            max={todayIso}
            required
            aria-required="true"
            aria-invalid={errors.date ? "true" : undefined}
            aria-describedby={errors.date ? `${idPrefix}-date-error` : undefined}
            className={errors.date ? errorInputClasses : inputClasses}
          />
          <FieldError id={`${idPrefix}-date-error`} message={errors.date} />
        </div>
      </div>

      <div>
        <label
          htmlFor={`${idPrefix}-notes`}
          className="block text-sm font-semibold text-slate-900"
        >
          Notes <span className="sr-only">(optional)</span>
        </label>
        <textarea
          id={`${idPrefix}-notes`}
          name="notes"
          rows={2}
          defaultValue={initialInteraction?.notes ?? ""}
          maxLength={INTERACTION_NOTES_MAX_LENGTH}
          aria-invalid={errors.notes ? "true" : undefined}
          aria-describedby={errors.notes ? `${idPrefix}-notes-error` : undefined}
          placeholder="Optional: what happened, next steps"
          className={errors.notes ? errorInputClasses : inputClasses}
        />
        <FieldError id={`${idPrefix}-notes-error`} message={errors.notes} />
      </div>

      <div className="flex flex-wrap gap-3">
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex items-center justify-center rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? "Saving..." : submitLabel}
        </button>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center justify-center rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
          >
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
