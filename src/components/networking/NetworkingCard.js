"use client";

import { useState } from "react";
import { NETWORKING_STATUS_LABELS } from "@/lib/networking-constants";
import { INTERACTION_TYPE_LABELS } from "@/lib/interactions-constants";
import InteractionForm from "./InteractionForm";
import NetworkingForm from "./NetworkingForm";

const statusBadgeClasses = {
  new: "bg-blue-100 text-blue-800",
  "follow-up": "bg-amber-100 text-amber-800",
  connected: "bg-green-100 text-green-800",
  archived: "bg-slate-100 text-slate-600",
};

export default function NetworkingCard({
  contact,
  isEditing,
  organizations,
  onEdit,
  onDelete,
  onUpdate,
  onCancelEdit,
  onCreateInteraction,
  onUpdateInteraction,
  onDeleteInteraction,
}) {
  const [isAddingInteraction, setIsAddingInteraction] = useState(false);
  const [editingInteractionId, setEditingInteractionId] = useState(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [confirmingInteractionDeleteId, setConfirmingInteractionDeleteId] =
    useState(null);

  if (isEditing) {
    return (
      <li className="rounded-xl border border-blue-200 bg-blue-50/40 p-6 shadow-sm">
        <h3 className="text-sm font-semibold uppercase tracking-widest text-slate-500">
          Editing contact
        </h3>
        <div className="mt-4">
          <NetworkingForm
            initialContact={contact}
            organizations={organizations}
            submitLabel="Save Changes"
            onSubmit={(values) => onUpdate(contact.id, values)}
            onCancel={onCancelEdit}
          />
        </div>
      </li>
    );
  }

  const interactionCount = contact.interactions?.length ?? 0;

  return (
    <li className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm transition-shadow hover:shadow-md">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            {contact.name}
          </h3>
          <p className="mt-1 text-sm text-slate-600">
            {[contact.jobTitle, contact.company].filter(Boolean).join(" · ") ||
              "No organization linked"}
          </p>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ${
            statusBadgeClasses[contact.status] ?? statusBadgeClasses.archived
          }`}
        >
          {NETWORKING_STATUS_LABELS[contact.status] ?? contact.status}
        </span>
      </div>

      <dl className="mt-3 grid gap-x-6 gap-y-1 text-xs text-slate-500 sm:grid-cols-2">
        <div className="flex gap-1">
          <dt className="font-semibold">Last contact:</dt>
          <dd>
            <time dateTime={contact.contactDate}>{contact.contactDate}</time>
          </dd>
        </div>
        <div className="flex gap-1">
          <dt className="font-semibold">Email:</dt>
          <dd>{contact.email || "not set"}</dd>
        </div>
      </dl>

      {contact.notes && (
        <p className="mt-3 text-sm leading-6 text-slate-600">{contact.notes}</p>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onEdit}
          className="inline-flex items-center justify-center rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
        >
          Edit
        </button>
        {confirmingDelete ? (
          <>
            <span className="self-center text-xs font-medium text-red-700">
              Delete contact and its {interactionCount} interaction
              {interactionCount === 1 ? "" : "s"}?
            </span>
            <button
              type="button"
              onClick={() => onDelete()}
              className="inline-flex items-center justify-center rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 transition-colors hover:border-red-400 hover:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2"
            >
              Yes, delete
            </button>
            <button
              type="button"
              onClick={() => setConfirmingDelete(false)}
              className="inline-flex items-center justify-center rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
            >
              Cancel
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmingDelete(true)}
            aria-label={`Delete contact: ${contact.name}`}
            className="inline-flex items-center justify-center rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 transition-colors hover:border-red-400 hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2"
          >
            Delete
          </button>
        )}
      </div>

      <section
        aria-label={`Interaction history for ${contact.name}`}
        className="mt-5 rounded-lg border border-slate-200 bg-slate-50/60 p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-xs font-semibold uppercase tracking-widest text-slate-500">
            Interaction history ({interactionCount})
          </h4>
          {!isAddingInteraction && !editingInteractionId && (
            <button
              type="button"
              onClick={() => setIsAddingInteraction(true)}
              className="inline-flex items-center justify-center rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
            >
              Add interaction
            </button>
          )}
        </div>

        {isAddingInteraction && (
          <div className="mt-4 rounded-lg border border-slate-200 bg-white p-4">
            <InteractionForm
              submitLabel="Add Interaction"
              onSubmit={async (values) => {
                const result = await onCreateInteraction(contact.id, values);
                if (result?.ok) {
                  setIsAddingInteraction(false);
                }
                return result;
              }}
              onCancel={() => setIsAddingInteraction(false)}
            />
          </div>
        )}

        {interactionCount === 0 && !isAddingInteraction ? (
          <p className="mt-3 text-xs text-slate-500">
            No interactions recorded yet. Log calls, emails, and meetings to
            build the history for this contact.
          </p>
        ) : (
          <ul className="mt-3 space-y-2" aria-label="Interactions">
            {contact.interactions.map((interaction) =>
              editingInteractionId === interaction.id ? (
                <li
                  key={interaction.id}
                  className="rounded-lg border border-blue-200 bg-white p-4"
                >
                  <InteractionForm
                    initialInteraction={interaction}
                    submitLabel="Save Changes"
                    onSubmit={async (values) => {
                      const result = await onUpdateInteraction(
                        contact.id,
                        interaction.id,
                        values
                      );
                      if (result?.ok) {
                        setEditingInteractionId(null);
                      }
                      return result;
                    }}
                    onCancel={() => setEditingInteractionId(null)}
                  />
                </li>
              ) : (
                <li
                  key={interaction.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900">
                      {INTERACTION_TYPE_LABELS[interaction.type] ??
                        interaction.type}{" "}
                      ·{" "}
                      <time dateTime={interaction.date}>
                        {interaction.date}
                      </time>
                    </p>
                    {interaction.notes && (
                      <p className="mt-0.5 text-xs leading-5 text-slate-600">
                        {interaction.notes}
                      </p>
                    )}
                  </div>
                  {confirmingInteractionDeleteId === interaction.id ? (
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium text-slate-600">
                        Delete?
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteInteraction(contact.id, interaction.id);
                          setConfirmingInteractionDeleteId(null);
                        }}
                        className="rounded-lg border border-red-300 px-2.5 py-1 text-xs font-semibold text-red-700 transition-colors hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2"
                      >
                        Yes
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmingInteractionDeleteId(null)}
                        className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingInteractionId(interaction.id)}
                        className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmingInteractionDeleteId(interaction.id)
                        }
                        aria-label={`Delete interaction from ${interaction.date}`}
                        className="rounded-lg border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-700 transition-colors hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2"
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
      </section>
    </li>
  );
}
