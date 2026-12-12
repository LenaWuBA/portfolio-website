"use client";

import { useEffect, useState } from "react";
import { INTERACTION_TYPE_LABELS } from "@/lib/interactions-constants";
import NetworkingCard from "./NetworkingCard";
import NetworkingForm from "./NetworkingForm";
import InteractionForm from "./InteractionForm";
import OrganizationManager from "./OrganizationManager";

const initialFeedback = { status: "idle", message: "" };

const TABS = [
  { id: "contacts", label: "Contacts" },
  { id: "organizations", label: "Organizations" },
  { id: "interactions", label: "Interactions" },
];

const tabButtonClasses = (isActive) =>
  `inline-flex items-center justify-center rounded-lg border px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2 ${
    isActive
      ? "border-blue-700 bg-blue-700 text-white"
      : "border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50"
  }`;

function byInteractionDateDesc(a, b) {
  if (a.date < b.date) return 1;
  if (a.date > b.date) return -1;
  return a.createdAt < b.createdAt ? -1 : 1;
}

async function apiRequest(url, options) {
  const response = await fetch(url, options);
  const data = await response.json().catch(() => null);
  return { response, data };
}

async function fetchNetworkingData() {
  try {
    const [
      { response: contactsResponse, data: contactsData },
      { response: orgsResponse, data: orgsData },
    ] = await Promise.all([
      apiRequest("/api/networking"),
      apiRequest("/api/organizations"),
    ]);
    if (
      contactsResponse.ok &&
      contactsData?.status === "success" &&
      orgsResponse.ok &&
      orgsData?.status === "success"
    ) {
      return {
        contacts: contactsData.contacts,
        organizations: orgsData.organizations,
        error: "",
      };
    }
    return {
      contacts: [],
      organizations: [],
      error:
        contactsData?.message ??
        orgsData?.message ??
        "Networking data could not be loaded.",
    };
  } catch {
    return {
      contacts: [],
      organizations: [],
      error: "Network error: could not load networking data.",
    };
  }
}

export default function NetworkingTracker() {
  const [contacts, setContacts] = useState(null);
  const [organizations, setOrganizations] = useState([]);
  const [loadError, setLoadError] = useState("");
  const [feedback, setFeedback] = useState(initialFeedback);
  const [editingId, setEditingId] = useState(null);
  const [activeTab, setActiveTab] = useState("contacts");
  const [logFormContactId, setLogFormContactId] = useState("");
  const [interactionFilter, setInteractionFilter] = useState("all");
  const [editingInteractionId, setEditingInteractionId] = useState(null);
  const [confirmingInteractionDeleteId, setConfirmingInteractionDeleteId] =
    useState(null);

  useEffect(() => {
    let active = true;
    fetchNetworkingData().then((result) => {
      if (!active) return;
      setContacts(result.contacts);
      setOrganizations(result.organizations);
      setLoadError(result.error);
    });
    return () => {
      active = false;
    };
  }, []);

  function handleLoadRetry() {
    setContacts(null);
    setLoadError("");
    fetchNetworkingData().then((result) => {
      setContacts(result.contacts);
      setOrganizations(result.organizations);
      setLoadError(result.error);
    });
  }

  function handleLogInteraction(contactId) {
    setLogFormContactId(contactId);
    setActiveTab("interactions");
  }

  async function handleAddContact(values) {
    try {
      const { response, data } = await apiRequest("/api/networking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });

      if (!data) {
        setFeedback({
          status: "error",
          message: "Unexpected server response. Please try again later.",
        });
        return { ok: false, errors: {} };
      }

      if (response.status === 201 && data.status === "success") {
        setContacts((current) => [data.contact, ...(current ?? [])]);
        if (values.company && !values.organizationId) {
          const refreshed = await apiRequest("/api/organizations");
          if (refreshed.data?.status === "success") {
            setOrganizations(refreshed.data.organizations);
          }
        }
        setFeedback({
          status: "success",
          message: `Contact "${data.contact.name}" added.`,
        });
        return { ok: true, errors: {} };
      }

      if (response.status === 400) {
        return { ok: false, errors: data.errors ?? {} };
      }

      setFeedback({
        status: "error",
        message:
          data.message ??
          "Sorry, the contact could not be saved right now. Please try again later.",
      });
      return { ok: false, errors: data.errors ?? {} };
    } catch {
      setFeedback({
        status: "error",
        message:
          "Network error: could not reach the server. Please check your connection and try again.",
      });
      return { ok: false, errors: {} };
    }
  }

  async function handleUpdateContact(id, values) {
    try {
      const { response, data } = await apiRequest(`/api/networking/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });

      if (!data) {
        setFeedback({
          status: "error",
          message: "Unexpected server response. Please try again later.",
        });
        return { ok: false, errors: {} };
      }

      if (response.ok && data.status === "success") {
        setContacts((current) =>
          (current ?? []).map((contact) =>
            contact.id === id ? data.contact : contact
          )
        );
        setEditingId(null);
        const refreshed = await apiRequest("/api/organizations");
        if (refreshed.data?.status === "success") {
          setOrganizations(refreshed.data.organizations);
        }
        setFeedback({
          status: "success",
          message: `Contact "${data.contact.name}" updated.`,
        });
        return { ok: true, errors: {} };
      }

      if (response.status === 400) {
        return { ok: false, errors: data.errors ?? {} };
      }

      setFeedback({
        status: "error",
        message:
          data.message ??
          "Sorry, the contact could not be updated right now. Please try again later.",
      });
      return { ok: false, errors: data.errors ?? {} };
    } catch {
      setFeedback({
        status: "error",
        message:
          "Network error: could not reach the server. Please check your connection and try again.",
      });
      return { ok: false, errors: {} };
    }
  }

  async function handleDeleteContact(id) {
    const target = (contacts ?? []).find((contact) => contact.id === id);
    try {
      const { response, data } = await apiRequest(`/api/networking/${id}`, {
        method: "DELETE",
      });

      if (!data) {
        setFeedback({
          status: "error",
          message: "Unexpected server response. Please try again later.",
        });
        return;
      }

      if (response.ok && data.status === "success") {
        setContacts((current) =>
          (current ?? []).filter((contact) => contact.id !== id)
        );
        if (editingId === id) {
          setEditingId(null);
        }
        if (logFormContactId === id) {
          setLogFormContactId("");
        }
        if (interactionFilter === id) {
          setInteractionFilter("all");
        }
        setFeedback({
          status: "success",
          message: target
            ? `Contact "${target.name}" deleted, including its interactions.`
            : "Contact deleted.",
        });
        return;
      }

      setFeedback({
        status: "error",
        message:
          data.message ??
          "Sorry, the contact could not be deleted right now. Please try again later.",
      });
    } catch {
      setFeedback({
        status: "error",
        message:
          "Network error: could not reach the server. Please check your connection and try again.",
      });
    }
  }

  async function handleCreateOrganization(values) {
    try {
      const { response, data } = await apiRequest("/api/organizations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });

      if (!data) {
        setFeedback({
          status: "error",
          message: "Unexpected server response. Please try again later.",
        });
        return { ok: false, errors: {} };
      }

      if (response.status === 201 && data.status === "success") {
        setOrganizations((current) =>
          [...(current ?? []), data.organization].sort((a, b) =>
            a.name.localeCompare(b.name)
          )
        );
        setFeedback({
          status: "success",
          message: `Organization "${data.organization.name}" added.`,
        });
        return { ok: true, errors: {} };
      }

      if (response.status === 400 || response.status === 409) {
        return { ok: false, errors: data.errors ?? {} };
      }

      setFeedback({
        status: "error",
        message: data.message ?? "The organization could not be saved.",
      });
      return { ok: false, errors: data.errors ?? {} };
    } catch {
      setFeedback({
        status: "error",
        message:
          "Network error: could not reach the server. Please check your connection and try again.",
      });
      return { ok: false, errors: {} };
    }
  }

  async function handleUpdateOrganization(id, values) {
    try {
      const { response, data } = await apiRequest(`/api/organizations/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });

      if (!data) {
        setFeedback({
          status: "error",
          message: "Unexpected server response. Please try again later.",
        });
        return { ok: false, errors: {} };
      }

      if (response.ok && data.status === "success") {
        setOrganizations((current) =>
          (current ?? [])
            .map((organization) =>
              organization.id === id ? data.organization : organization
            )
            .sort((a, b) => a.name.localeCompare(b.name))
        );
        setContacts((current) =>
          (current ?? []).map((contact) =>
            contact.organizationId === id
              ? {
                  ...contact,
                  company: data.organization.name,
                  organization: {
                    id: data.organization.id,
                    name: data.organization.name,
                  },
                }
              : contact
          )
        );
        setFeedback({
          status: "success",
          message: `Organization "${data.organization.name}" updated.`,
        });
        return { ok: true, errors: {} };
      }

      if (response.status === 400 || response.status === 409) {
        return { ok: false, errors: data.errors ?? {} };
      }

      setFeedback({
        status: "error",
        message: data.message ?? "The organization could not be updated.",
      });
      return { ok: false, errors: data.errors ?? {} };
    } catch {
      setFeedback({
        status: "error",
        message:
          "Network error: could not reach the server. Please check your connection and try again.",
      });
      return { ok: false, errors: {} };
    }
  }

  async function handleDeleteOrganization(id) {
    const target = organizations.find((organization) => organization.id === id);
    try {
      const { response, data } = await apiRequest(`/api/organizations/${id}`, {
        method: "DELETE",
      });

      if (!data) {
        setFeedback({
          status: "error",
          message: "Unexpected server response. Please try again later.",
        });
        return;
      }

      if (response.ok && data.status === "success") {
        setOrganizations((current) =>
          (current ?? []).filter((organization) => organization.id !== id)
        );
        setContacts((current) =>
          (current ?? []).map((contact) =>
            contact.organizationId === id
              ? { ...contact, organizationId: "", organization: null, company: "" }
              : contact
          )
        );
        setFeedback({
          status: "success",
          message: `Organization "${target?.name ?? ""}" deleted. Its contacts were kept.`,
        });
        return;
      }

      setFeedback({
        status: "error",
        message: data.message ?? "The organization could not be deleted.",
      });
    } catch {
      setFeedback({
        status: "error",
        message:
          "Network error: could not reach the server. Please check your connection and try again.",
      });
    }
  }

  async function handleCreateInteraction(values) {
    try {
      const { response, data } = await apiRequest("/api/interactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });

      if (!data) {
        setFeedback({
          status: "error",
          message: "Unexpected server response. Please try again later.",
        });
        return { ok: false, errors: {} };
      }

      if (response.status === 201 && data.status === "success") {
        const contactId = data.interaction.contactId;
        setContacts((current) =>
          (current ?? []).map((contact) =>
            contact.id === contactId
              ? {
                  ...contact,
                  interactions: [
                    ...contact.interactions,
                    data.interaction,
                  ].sort(byInteractionDateDesc),
                }
              : contact
          )
        );
        setFeedback({
          status: "success",
          message: `Interaction logged for "${data.interaction.contactName ?? "contact"}".`,
        });
        return { ok: true, errors: {} };
      }

      if (response.status === 400) {
        return { ok: false, errors: data.errors ?? {} };
      }

      setFeedback({
        status: "error",
        message: data.message ?? "The interaction could not be saved.",
      });
      return { ok: false, errors: data.errors ?? {} };
    } catch {
      setFeedback({
        status: "error",
        message:
          "Network error: could not reach the server. Please check your connection and try again.",
      });
      return { ok: false, errors: {} };
    }
  }

  async function handleUpdateInteraction(originalInteraction, values) {
    try {
      const { response, data } = await apiRequest(
        `/api/interactions/${originalInteraction.id}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(values),
        }
      );

      if (!data) {
        setFeedback({
          status: "error",
          message: "Unexpected server response. Please try again later.",
        });
        return { ok: false, errors: {} };
      }

      if (response.ok && data.status === "success") {
        const updated = data.interaction;
        setContacts((current) => {
          const withoutOld = (current ?? []).map((contact) => ({
            ...contact,
            interactions: contact.interactions.filter(
              (interaction) => interaction.id !== updated.id
            ),
          }));
          return withoutOld.map((contact) =>
            contact.id === updated.contactId
              ? {
                  ...contact,
                  interactions: [...contact.interactions, updated].sort(
                    byInteractionDateDesc
                  ),
                }
              : contact
          );
        });
        setEditingInteractionId(null);
        setFeedback({
          status: "success",
          message: `Interaction updated for "${updated.contactName ?? "contact"}".`,
        });
        return { ok: true, errors: {} };
      }

      if (response.status === 400) {
        return { ok: false, errors: data.errors ?? {} };
      }

      setFeedback({
        status: "error",
        message: data.message ?? "The interaction could not be updated.",
      });
      return { ok: false, errors: data.errors ?? {} };
    } catch {
      setFeedback({
        status: "error",
        message:
          "Network error: could not reach the server. Please check your connection and try again.",
      });
      return { ok: false, errors: {} };
    }
  }

  async function handleDeleteInteraction(interaction) {
    try {
      const { response, data } = await apiRequest(
        `/api/interactions/${interaction.id}`,
        { method: "DELETE" }
      );

      if (!data) {
        setFeedback({
          status: "error",
          message: "Unexpected server response. Please try again later.",
        });
        return;
      }

      if (response.ok && data.status === "success") {
        setContacts((current) =>
          (current ?? []).map((contact) =>
            contact.id === interaction.contactId
              ? {
                  ...contact,
                  interactions: contact.interactions.filter(
                    (existing) => existing.id !== interaction.id
                  ),
                }
              : contact
          )
        );
        setFeedback({
          status: "success",
          message: "Interaction deleted.",
        });
        return;
      }

      setFeedback({
        status: "error",
        message: data.message ?? "The interaction could not be deleted.",
      });
    } catch {
      setFeedback({
        status: "error",
        message:
          "Network error: could not reach the server. Please check your connection and try again.",
      });
    }
  }

  if (contacts === null) {
    return (
      <p role="status" className="mt-10 text-sm text-slate-500">
        Loading networking contacts...
      </p>
    );
  }

  const allInteractions = (contacts ?? []).flatMap((contact) =>
    contact.interactions.map((interaction) => ({
      ...interaction,
      contactName: contact.name,
    }))
  );
  const visibleInteractions =
    interactionFilter === "all"
      ? allInteractions
      : allInteractions.filter(
          (interaction) => interaction.contactId === interactionFilter
        );

  return (
    <div className="mt-10 space-y-8">
      {loadError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3"
        >
          <p className="text-sm font-medium text-red-800">{loadError}</p>
          <button
            type="button"
            onClick={handleLoadRetry}
            className="inline-flex items-center justify-center rounded-lg border border-red-300 px-3 py-2 text-xs font-semibold text-red-700 transition-colors hover:border-red-400 hover:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2"
          >
            Try again
          </button>
        </div>
      )}

      {feedback.status !== "idle" && feedback.message && (
        <p
          role={feedback.status === "success" ? "status" : "alert"}
          className={`rounded-lg border px-4 py-3 text-sm font-medium ${
            feedback.status === "success"
              ? "border-green-200 bg-green-50 text-green-800"
              : "border-red-200 bg-red-50 text-red-800"
          }`}
        >
          {feedback.message}
        </p>
      )}

      <div
        role="tablist"
        aria-label="Networking sections"
        className="flex flex-wrap gap-2 border-b border-slate-200 pb-4"
      >
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={tabButtonClasses(activeTab === tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === "contacts" && (
        <>
          <section aria-labelledby="add-networking-heading">
            <h2
              id="add-networking-heading"
              className="text-sm font-semibold uppercase tracking-widest text-slate-500"
            >
              Add a contact
            </h2>
            <div className="mt-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <NetworkingForm
                organizations={organizations}
                submitLabel="Add Contact"
                onSubmit={handleAddContact}
              />
            </div>
          </section>

          <section aria-labelledby="networking-list-heading">
            <h2
              id="networking-list-heading"
              className="text-sm font-semibold uppercase tracking-widest text-slate-500"
            >
              Your network
            </h2>
            <div className="mt-4">
              {contacts.length === 0 && !loadError ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-6 py-12 text-center">
                  <p className="text-lg font-semibold text-slate-900">
                    No contacts yet
                  </p>
                  <p className="mt-2 text-sm leading-6 text-slate-600">
                    Add your first networking contact with the form above.
                    Records are saved in PostgreSQL through the REST API.
                  </p>
                </div>
              ) : (
                <ul className="space-y-4" aria-label="Your networking contacts">
                  {contacts.map((contact) => (
                    <NetworkingCard
                      key={contact.id}
                      contact={contact}
                      organizations={organizations}
                      isEditing={editingId === contact.id}
                      onEdit={() => setEditingId(contact.id)}
                      onDelete={() => handleDeleteContact(contact.id)}
                      onUpdate={handleUpdateContact}
                      onCancelEdit={() => setEditingId(null)}
                      onLogInteraction={handleLogInteraction}
                    />
                  ))}
                </ul>
              )}
            </div>
          </section>
        </>
      )}

      {activeTab === "organizations" && (
        <section aria-labelledby="organizations-heading">
          <h2
            id="organizations-heading"
            className="text-sm font-semibold uppercase tracking-widest text-slate-500"
          >
            Organizations
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            Organizations group your contacts. Deleting an organization keeps its
            contacts — they simply lose the organization link.
          </p>
          <div className="mt-4">
            <OrganizationManager
              organizations={organizations}
              onCreate={handleCreateOrganization}
              onUpdate={handleUpdateOrganization}
              onDelete={handleDeleteOrganization}
            />
          </div>
        </section>
      )}

      {activeTab === "interactions" && (
        <section aria-labelledby="interactions-heading">
          <h2
            id="interactions-heading"
            className="text-sm font-semibold uppercase tracking-widest text-slate-500"
          >
            Interactions
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            Log the calls, emails, meetings, and events that make up each
            relationship. Every interaction is linked to one contact.
          </p>

          <div className="mt-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="text-sm font-semibold text-slate-900">
              Log an interaction
            </h3>
            {contacts.length === 0 ? (
              <p className="mt-3 text-sm text-slate-600">
                You have no contacts yet. Switch to the Contacts tab and add a
                contact first — every interaction must belong to a contact.
              </p>
            ) : (
              <div className="mt-4">
                <InteractionForm
                  key={logFormContactId || "new"}
                  contacts={contacts}
                  initialContactId={logFormContactId}
                  submitLabel="Log Interaction"
                  onSubmit={handleCreateInteraction}
                />
              </div>
            )}
          </div>

          <div className="mt-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-slate-900">
                Interaction log ({visibleInteractions.length})
              </h3>
              <div className="flex items-center gap-2">
                <label
                  htmlFor="interaction-filter"
                  className="text-xs font-semibold text-slate-600"
                >
                  Filter by contact
                </label>
                <select
                  id="interaction-filter"
                  value={interactionFilter}
                  onChange={(event) =>
                    setInteractionFilter(event.target.value)
                  }
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/30"
                >
                  <option value="all">All contacts</option>
                  {contacts.map((contact) => (
                    <option key={contact.id} value={contact.id}>
                      {contact.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {visibleInteractions.length === 0 ? (
              <p className="mt-4 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-6 py-8 text-center text-sm text-slate-600">
                No interactions in this view yet.
              </p>
            ) : (
              <ul className="mt-4 space-y-3" aria-label="Interactions">
                {visibleInteractions.map((interaction) =>
                  editingInteractionId === interaction.id ? (
                    <li
                      key={interaction.id}
                      className="rounded-xl border border-blue-200 bg-blue-50/40 p-5"
                    >
                      <h4 className="text-xs font-semibold uppercase tracking-widest text-slate-500">
                        Editing interaction
                      </h4>
                      <div className="mt-3">
                        <InteractionForm
                          initialInteraction={interaction}
                          contacts={contacts}
                          initialContactId={interaction.contactId}
                          submitLabel="Save Changes"
                          onSubmit={(values) =>
                            handleUpdateInteraction(interaction, values)
                          }
                          onCancel={() => setEditingInteractionId(null)}
                        />
                      </div>
                    </li>
                  ) : (
                    <li
                      key={interaction.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900">
                          {INTERACTION_TYPE_LABELS[interaction.type] ??
                            interaction.type}{" "}
                          ·{" "}
                          <time dateTime={interaction.date}>
                            {interaction.date}
                          </time>
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          with {interaction.contactName}
                        </p>
                        {interaction.notes && (
                          <p className="mt-1 text-xs leading-5 text-slate-600">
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
                              handleDeleteInteraction(interaction);
                              setConfirmingInteractionDeleteId(null);
                            }}
                            className="rounded-lg border border-red-300 px-2.5 py-1 text-xs font-semibold text-red-700 transition-colors hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2"
                          >
                            Yes
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmingInteractionDeleteId(null)
                            }
                            className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setEditingInteractionId(interaction.id)
                            }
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
          </div>
        </section>
      )}
    </div>
  );
}
