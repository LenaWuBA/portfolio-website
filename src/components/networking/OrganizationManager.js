"use client";

import { useState } from "react";
import {
  ORGANIZATION_INDUSTRY_MAX_LENGTH,
  ORGANIZATION_NAME_MAX_LENGTH,
} from "@/lib/organizations-constants";
import FieldError, { errorInputClasses, inputClasses } from "@/components/goals/FieldError";

function OrganizationForm({ initialOrganization = null, submitLabel, onSubmit, onCancel = null }) {
  const isEditing = Boolean(initialOrganization);
  const idPrefix = isEditing ? "edit-organization" : "new-organization";
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  function validateLocally(values) {
    const errors = {};
    if (!values.name) errors.name = "Please enter an organization name.";
    return errors;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const values = {
      name: String(formData.get("name") ?? "").trim(),
      industry: String(formData.get("industry") ?? "").trim(),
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
        event.currentTarget.reset();
      }
    } else {
      setErrors(result.errors ?? {});
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label
            htmlFor={`${idPrefix}-name`}
            className="block text-sm font-semibold text-slate-900"
          >
            Organization name <span aria-hidden="true">*</span>
            <span className="sr-only">(required)</span>
          </label>
          <input
            type="text"
            id={`${idPrefix}-name`}
            name="name"
            defaultValue={initialOrganization?.name ?? ""}
            maxLength={ORGANIZATION_NAME_MAX_LENGTH}
            required
            aria-required="true"
            aria-invalid={errors.name ? "true" : undefined}
            aria-describedby={errors.name ? `${idPrefix}-name-error` : undefined}
            placeholder="Where do they work?"
            className={errors.name ? errorInputClasses : inputClasses}
          />
          <FieldError id={`${idPrefix}-name-error`} message={errors.name} />
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-industry`}
            className="block text-sm font-semibold text-slate-900"
          >
            Industry <span className="sr-only">(optional)</span>
          </label>
          <input
            type="text"
            id={`${idPrefix}-industry`}
            name="industry"
            defaultValue={initialOrganization?.industry ?? ""}
            maxLength={ORGANIZATION_INDUSTRY_MAX_LENGTH}
            aria-invalid={errors.industry ? "true" : undefined}
            aria-describedby={errors.industry ? `${idPrefix}-industry-error` : undefined}
            placeholder="Optional: industry or sector"
            className={errors.industry ? errorInputClasses : inputClasses}
          />
          <FieldError id={`${idPrefix}-industry-error`} message={errors.industry} />
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex items-center justify-center rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? "Saving..." : submitLabel}
        </button>
        {isEditing && onCancel && (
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

export default function OrganizationManager({
  organizations,
  onCreate,
  onUpdate,
  onDelete,
}) {
  const [editingId, setEditingId] = useState(null);
  const [confirmingDeleteId, setConfirmingDeleteId] = useState(null);

  async function handleCreate(values) {
    const result = await onCreate(values);
    return result;
  }

  async function handleUpdate(id, values) {
    const result = await onUpdate(id, values);
    if (result?.ok) {
      setEditingId(null);
    }
    return result;
  }

  async function handleConfirmDelete(id) {
    await onDelete(id);
    setConfirmingDeleteId(null);
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h3 className="text-sm font-semibold text-slate-900">Add an organization</h3>
        <div className="mt-4">
          <OrganizationForm submitLabel="Add Organization" onSubmit={handleCreate} />
        </div>
      </div>

      {organizations.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-6 py-8 text-center text-sm text-slate-600">
          No organizations yet. Adding one here lets you reuse it on any contact.
        </p>
      ) : (
        <ul className="space-y-3" aria-label="Organizations">
          {organizations.map((organization) =>
            editingId === organization.id ? (
              <li
                key={organization.id}
                className="rounded-xl border border-blue-200 bg-blue-50/40 p-6 shadow-sm"
              >
                <h3 className="text-sm font-semibold uppercase tracking-widest text-slate-500">
                  Editing organization
                </h3>
                <div className="mt-4">
                  <OrganizationForm
                    initialOrganization={organization}
                    submitLabel="Save Changes"
                    onSubmit={(values) => handleUpdate(organization.id, values)}
                    onCancel={() => setEditingId(null)}
                  />
                </div>
              </li>
            ) : (
              <li
                key={organization.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    {organization.name}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {organization.industry || "Industry not set"} ·{" "}
                    {organization.contactCount === 1
                      ? "1 contact"
                      : `${organization.contactCount ?? 0} contacts`}
                  </p>
                </div>
                {confirmingDeleteId === organization.id ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-medium text-slate-600">
                      Delete? Its contacts are preserved.
                    </span>
                    <button
                      type="button"
                      onClick={() => handleConfirmDelete(organization.id)}
                      className="rounded-lg border border-red-300 px-3 py-1.5 text-xs font-semibold text-red-700 transition-colors hover:border-red-400 hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2"
                    >
                      Yes, delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmingDeleteId(null)}
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingId(organization.id)}
                      className="inline-flex items-center justify-center rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmingDeleteId(organization.id)}
                      aria-label={`Delete organization: ${organization.name}`}
                      className="inline-flex items-center justify-center rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 transition-colors hover:border-red-400 hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2"
                    >
                      Delete
                    </button>
                  </div>
                )}
              </li>
            )
          )}
        </ul>
      )}
    </div>
  );
}
