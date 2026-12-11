import { NextResponse } from "next/server";
import {
  deleteInteraction,
  getInteractionById,
  logApiRequest,
  updateInteraction,
} from "@/lib/networking";
import {
  normalizeInteractionValues,
  validateInteractionFields,
} from "@/lib/interactions-constants";

const ENDPOINT = "/api/interactions/:id";

function respond(method, status, payload) {
  logApiRequest(method, ENDPOINT, status);
  return NextResponse.json(payload, { status });
}

function invalidIdResponse(method) {
  return respond(method, 400, {
    status: "error",
    message: "A valid interaction id is required.",
    errors: {},
  });
}

function notFoundResponse(method) {
  return respond(method, 404, {
    status: "error",
    message: "Interaction not found.",
    errors: {},
  });
}

function invalidBodyResponse(method) {
  return respond(method, 400, {
    status: "error",
    message: "Request body must be valid JSON.",
    errors: {},
  });
}

function validationErrorResponse(method, errors) {
  return respond(method, 400, {
    status: "error",
    message: "Please fix the highlighted fields and try again.",
    errors,
  });
}

export async function GET(request, { params }) {
  const { id } = await params;
  if (!id) {
    return invalidIdResponse(request.method);
  }

  try {
    const interaction = await getInteractionById(id);
    if (!interaction) {
      return notFoundResponse(request.method);
    }
    return respond(request.method, 200, {
      status: "success",
      interaction,
    });
  } catch {
    return respond(request.method, 500, {
      status: "error",
      message:
        "Interaction could not be read right now. Please try again later.",
      errors: {},
    });
  }
}

export async function PUT(request, { params }) {
  const { id } = await params;
  if (!id) {
    return invalidIdResponse(request.method);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return invalidBodyResponse(request.method);
  }

  const values = normalizeInteractionValues(body);
  const errors = validateInteractionFields(values.type, values.date, values.notes);
  if (!values.contactId) {
    errors.contactId = "An interaction must be linked to a contact.";
  }
  if (Object.keys(errors).length > 0) {
    return validationErrorResponse(request.method, errors);
  }

  try {
    const interaction = await updateInteraction(id, values);
    if (!interaction) {
      return notFoundResponse(request.method);
    }
    return respond(request.method, 200, {
      status: "success",
      message: "Interaction updated successfully.",
      interaction,
    });
  } catch (error) {
    if (error?.code === "P2003") {
      return respond(request.method, 400, {
        status: "error",
        message: "The referenced contact does not exist.",
        errors: {
          contactId: "The referenced contact does not exist.",
        },
      });
    }
    return respond(request.method, 500, {
      status: "error",
      message:
        "Sorry, the interaction could not be updated right now. Please try again later.",
      errors: {},
    });
  }
}

export async function PATCH(request, { params }) {
  const { id } = await params;
  if (!id) {
    return invalidIdResponse(request.method);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return invalidBodyResponse(request.method);
  }

  try {
    const existing = await getInteractionById(id);
    if (!existing) {
      return notFoundResponse(request.method);
    }

    const merged = normalizeInteractionValues({
      type: body?.type ?? existing.type,
      date: body?.date ?? existing.date,
      notes: body?.notes ?? existing.notes,
      contactId: body?.contactId ?? existing.contactId,
    });

    const errors = validateInteractionFields(merged.type, merged.date, merged.notes);
    if (!merged.contactId) {
      errors.contactId = "An interaction must be linked to a contact.";
    }
    if (Object.keys(errors).length > 0) {
      return validationErrorResponse(request.method, errors);
    }

    const interaction = await updateInteraction(id, merged);
    return respond(request.method, 200, {
      status: "success",
      message: "Interaction updated successfully.",
      interaction,
    });
  } catch (error) {
    if (error?.code === "P2003") {
      return respond(request.method, 400, {
        status: "error",
        message: "The referenced contact does not exist.",
        errors: {
          contactId: "The referenced contact does not exist.",
        },
      });
    }
    return respond(request.method, 500, {
      status: "error",
      message:
        "Sorry, the interaction could not be updated right now. Please try again later.",
      errors: {},
    });
  }
}

export async function DELETE(request, { params }) {
  const { id } = await params;
  if (!id) {
    return invalidIdResponse(request.method);
  }

  try {
    const deleted = await deleteInteraction(id);
    if (!deleted) {
      return notFoundResponse(request.method);
    }
    return respond(request.method, 200, {
      status: "success",
      message: "Interaction deleted successfully.",
    });
  } catch {
    return respond(request.method, 500, {
      status: "error",
      message:
        "Sorry, the interaction could not be deleted right now. Please try again later.",
      errors: {},
    });
  }
}
