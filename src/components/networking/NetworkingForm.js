"use client";

import { useState } from "react";
import {
  COMPANY_MAX_LENGTH,
  EMAIL_MAX_LENGTH,
  JOB_TITLE_MAX_LENGTH,
  NAME_MAX_LENGTH,
  NETWORKING_STATUS_LABELS,
  NETWORKING_STATUSES,
  NOTES_MAX_LENGTH,
  currentUtcDate,
} from "@/lib/networking-constants";
import FieldError, { errorInputClasses, inputClasses } from "@/components/goals/FieldError";

export default function NetworkingForm({
  initialContact = null,
  organizations = [],
  submitLabel,
  onSubmit,
  onCancel = null,
}) {
  const isEditing = Boolean(initialContact);
  const idPrefix = isEditing ? "edit" : "new";
  const todayIso = currentUtcDate();
  const initialOrgChoice = initialContact?.organizationId
    ? `org:${initialContact.organizationId}`
    : "none";
  const [orgChoice, setOrgChoice] = useState(initialOrgChoice);
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  function validateLocally(values, organizationChoice) {
    const errors = {};
    if (!values.name) errors.name = "Please enter a name.";
    if (organizationChoice === "new" && !values.company) {
      errors.company = "Please enter a company for the new organization.";
    }
    if (!values.contactDate) errors.contactDate = "Please enter the contact date.";
    if (!values.status) errors.status = "Please choose a status.";
    return errors;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const values = {
      name: String(formData.get("name") ?? "").trim(),
      jobTitle: String(formData.get("jobTitle") ?? "").trim(),
      email: String(formData.get("email") ?? "").trim(),
      company: String(formData.get("company") ?? "").trim(),
      contactDate: String(formData.get("contactDate") ?? "").trim(),
      status: String(formData.get("status") ?? "").trim(),
      notes: String(formData.get("notes") ?? "").trim(),
    };

    const localErrors = validateLocally(values, orgChoice);
    if (Object.keys(localErrors).length > 0) {
      setErrors(localErrors);
      return;
    }

    setErrors({});
    setIsSubmitting(true);
    const payload = {
      name: values.name,
      jobTitle: values.jobTitle,
      email: values.email,
      contactDate: values.contactDate,
      status: values.status,
      notes: values.notes,
      organizationId: orgChoice.startsWith("org:")
        ? orgChoice.slice(4)
        : "",
      company: orgChoice === "new" ? values.company : "",
    };
    let result;
    try {
      result = (await onSubmit(payload)) ?? { ok: true, errors: {} };
    } catch {
      result = { ok: false, errors: {} };
    }
    setIsSubmitting(false);

    if (result.ok) {
      setErrors({});
      setOrgChoice("none");
      if (!isEditing) {
        form.reset();
      }
    } else {
      setErrors(result.errors ?? {});
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6" noValidate>
      <div className="grid gap-6 sm:grid-cols-2">
        <div>
          <label
            htmlFor={`${idPrefix}-networking-name`}
            className="block text-sm font-semibold text-slate-900"
          >
            Name <span aria-hidden="true">*</span>
            <span className="sr-only">(required)</span>
          </label>
          <input
            type="text"
            id={`${idPrefix}-networking-name`}
            name="name"
            defaultValue={initialContact?.name ?? ""}
            maxLength={NAME_MAX_LENGTH}
            required
            aria-required="true"
            aria-invalid={errors.name ? "true" : undefined}
            aria-describedby={errors.name ? `${idPrefix}-networking-name-error` : undefined}
            placeholder="Who did you meet?"
            className={errors.name ? errorInputClasses : inputClasses}
          />
          <FieldError id={`${idPrefix}-networking-name-error`} message={errors.name} />
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-networking-jobtitle`}
            className="block text-sm font-semibold text-slate-900"
          >
            Job title <span className="sr-only">(optional)</span>
          </label>
          <input
            type="text"
            id={`${idPrefix}-networking-jobtitle`}
            name="jobTitle"
            defaultValue={initialContact?.jobTitle ?? ""}
            maxLength={JOB_TITLE_MAX_LENGTH}
            aria-invalid={errors.jobTitle ? "true" : undefined}
            aria-describedby={errors.jobTitle ? `${idPrefix}-networking-jobtitle-error` : undefined}
            placeholder="Optional: their role"
            className={errors.jobTitle ? errorInputClasses : inputClasses}
          />
          <FieldError id={`${idPrefix}-networking-jobtitle-error`} message={errors.jobTitle} />
        </div>
      </div>

      <div>
        <label
          htmlFor={`${idPrefix}-networking-organization`}
          className="block text-sm font-semibold text-slate-900"
        >
          Organization <span className="sr-only">(optional)</span>
        </label>
        <select
          id={`${idPrefix}-networking-organization`}
          name="organizationChoice"
          value={orgChoice}
          onChange={(event) => setOrgChoice(event.target.value)}
          className={inputClasses}
        >
          <option value="none">No organization</option>
          <option value="new">New organization...</option>
          {organizations.map((organization) => (
            <option key={organization.id} value={`org:${organization.id}`}>
              {organization.name}
            </option>
          ))}
        </select>
        <p className="mt-2 text-xs text-slate-500">
          Choose an existing organization to reuse it, pick “New organization…” to
          create one, or leave as no organization.
        </p>
        {errors.organizationId && (
          <FieldError id={`${idPrefix}-networking-organization-error`} message={errors.organizationId} />
        )}
      </div>

      {orgChoice === "new" && (
        <div>
          <label
            htmlFor={`${idPrefix}-networking-company`}
            className="block text-sm font-semibold text-slate-900"
          >
            New organization name <span aria-hidden="true">*</span>
            <span className="sr-only">(required)</span>
          </label>
          <input
            type="text"
            id={`${idPrefix}-networking-company`}
            name="company"
            maxLength={COMPANY_MAX_LENGTH}
            required
            aria-required="true"
            aria-invalid={errors.company ? "true" : undefined}
            aria-describedby={errors.company ? `${idPrefix}-networking-company-error` : undefined}
            placeholder="Where do they work?"
            className={errors.company ? errorInputClasses : inputClasses}
          />
          <FieldError id={`${idPrefix}-networking-company-error`} message={errors.company} />
        </div>
      )}

      <div className="grid gap-6 sm:grid-cols-2">
        <div>
          <label
            htmlFor={`${idPrefix}-networking-email`}
            className="block text-sm font-semibold text-slate-900"
          >
            Email <span className="sr-only">(optional)</span>
          </label>
          <input
            type="email"
            id={`${idPrefix}-networking-email`}
            name="email"
            defaultValue={initialContact?.email ?? ""}
            maxLength={EMAIL_MAX_LENGTH}
            aria-invalid={errors.email ? "true" : undefined}
            aria-describedby={errors.email ? `${idPrefix}-networking-email-error` : undefined}
            placeholder="Optional: their email address"
            className={errors.email ? errorInputClasses : inputClasses}
          />
          <FieldError id={`${idPrefix}-networking-email-error`} message={errors.email} />
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-networking-date`}
            className="block text-sm font-semibold text-slate-900"
          >
            Contact date (manual) <span aria-hidden="true">*</span>
            <span className="sr-only">(required)</span>
          </label>
          <input
            type="date"
            id={`${idPrefix}-networking-date`}
            name="contactDate"
            defaultValue={initialContact?.contactDate ?? ""}
            max={todayIso}
            required
            aria-required="true"
            aria-invalid={errors.contactDate ? "true" : undefined}
            aria-describedby={
              errors.contactDate
                ? `${idPrefix}-networking-date-error`
                : `${idPrefix}-networking-date-hint`
            }
            className={errors.contactDate ? errorInputClasses : inputClasses}
          />
          <p
            id={`${idPrefix}-networking-date-hint`}
            className="mt-1 text-xs text-slate-500"
          >
            Manually entered by you. The calculated Last Contact Date on the
            card also includes logged interactions.
          </p>
          <FieldError id={`${idPrefix}-networking-date-error`} message={errors.contactDate} />
        </div>
      </div>

      <div>
        <label
          htmlFor={`${idPrefix}-networking-status`}
          className="block text-sm font-semibold text-slate-900"
        >
          Status <span aria-hidden="true">*</span>
          <span className="sr-only">(required)</span>
        </label>
        <select
          id={`${idPrefix}-networking-status`}
          name="status"
          defaultValue={initialContact?.status ?? NETWORKING_STATUSES[0]}
          required
          aria-required="true"
          aria-invalid={errors.status ? "true" : undefined}
          aria-describedby={errors.status ? `${idPrefix}-networking-status-error` : undefined}
          className={errors.status ? errorInputClasses : inputClasses}
        >
          {NETWORKING_STATUSES.map((status) => (
            <option key={status} value={status}>
              {NETWORKING_STATUS_LABELS[status]}
            </option>
          ))}
        </select>
        <FieldError id={`${idPrefix}-networking-status-error`} message={errors.status} />
      </div>

      <div>
        <label
          htmlFor={`${idPrefix}-networking-notes`}
          className="block text-sm font-semibold text-slate-900"
        >
          Notes <span className="sr-only">(optional)</span>
        </label>
        <textarea
          id={`${idPrefix}-networking-notes`}
          name="notes"
          rows={3}
          defaultValue={initialContact?.notes ?? ""}
          maxLength={NOTES_MAX_LENGTH}
          aria-invalid={errors.notes ? "true" : undefined}
          aria-describedby={errors.notes ? `${idPrefix}-networking-notes-error` : undefined}
          placeholder="Optional: how you met, follow-up ideas, referrals"
          className={errors.notes ? errorInputClasses : inputClasses}
        />
        <FieldError id={`${idPrefix}-networking-notes-error`} message={errors.notes} />
      </div>

      <div className="flex flex-wrap gap-3">
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex items-center justify-center rounded-lg bg-blue-700 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? "Saving..." : submitLabel}
        </button>
        {isEditing && onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center justify-center rounded-lg border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 transition-colors hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
          >
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
