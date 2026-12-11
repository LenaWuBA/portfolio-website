"use client";

import { useEffect, useState } from "react";
import NetworkingCard from "./NetworkingCard";
import NetworkingForm from "./NetworkingForm";
import OrganizationManager from "./OrganizationManager";

const initialFeedback = { status: "idle", message: "" };

async function apiRequest(url, options) {
  const response = await fetch(url, options);
  const data = await response.json().catch(() => null);
  return { response, data };
}

async function fetchNetworkingData() {
  try {
    const [{ response: contactsResponse, data: contactsData }, { response: orgsResponse, data: orgsData }] =
      await Promise.all([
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

  async function handleCreateInteraction(contactId, values) {
    try {
      const { response, data } = await apiRequest("/api/interactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...values, contactId }),
      });

      if (!data) {
        setFeedback({
          status: "error",
          message: "Unexpected server response. Please try again later.",
        });
        return { ok: false, errors: {} };
      }

      if (response.status === 201 && data.status === "success") {
        setContacts((current) =>
          (current ?? []).map((contact) =>
            contact.id === contactId
              ? {
                  ...contact,
                  interactions: [
                    data.interaction,
                    ...contact.interactions,
                  ],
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

  async function handleUpdateInteraction(contactId, interactionId, values) {
    try {
      const { response, data } = await apiRequest(
        `/api/interactions/${interactionId}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...values, contactId }),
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
        setContacts((current) =>
          (current ?? []).map((contact) =>
            contact.id === contactId
              ? {
                  ...contact,
                  interactions: contact.interactions
                    .map((interaction) =>
                      interaction.id === interactionId
                        ? data.interaction
                        : interaction
                    )
                    .sort((a, b) => (a.date < b.date ? 1 : -1)),
                }
              : contact
          )
        );
        setFeedback({
          status: "success",
          message: "Interaction updated.",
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

  async function handleDeleteInteraction(contactId, interactionId) {
    try {
      const { response, data } = await apiRequest(
        `/api/interactions/${interactionId}`,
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
            contact.id === contactId
              ? {
                  ...contact,
                  interactions: contact.interactions.filter(
                    (interaction) => interaction.id !== interactionId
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

  return (
    <div className="mt-10 space-y-10">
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
                Add your first networking contact with the form above. Records
                are saved in PostgreSQL through the REST API.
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
                  onCreateInteraction={handleCreateInteraction}
                  onUpdateInteraction={handleUpdateInteraction}
                  onDeleteInteraction={handleDeleteInteraction}
                />
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
