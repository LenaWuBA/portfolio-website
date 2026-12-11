import { NextResponse } from "next/server";
import {
  createInteraction,
  listInteractions,
  logApiRequest,
} from "@/lib/networking";
import {
  normalizeInteractionValues,
  validateInteractionFields,
} from "@/lib/interactions-constants";

const ENDPOINT = "/api/interactions";

function respond(method, status, payload) {
  logApiRequest(method, ENDPOINT, status);
  return NextResponse.json(payload, { status });
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const contactId = searchParams.get("contactId") ?? "";

  try {
    const interactions = await listInteractions(contactId || null);
    return respond(request.method, 200, {
      status: "success",
      interactions,
    });
  } catch {
    return respond(request.method, 500, {
      status: "error",
      message:
        "Interactions could not be read right now. Please try again later.",
      interactions: [],
      errors: {},
    });
  }
}

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return respond(request.method, 400, {
      status: "error",
      message: "Request body must be valid JSON.",
      errors: {},
    });
  }

  const values = normalizeInteractionValues(body);
  const errors = validateInteractionFields(values.type, values.date, values.notes);
  if (!values.contactId) {
    errors.contactId = "An interaction must be linked to a contact.";
  }
  if (Object.keys(errors).length > 0) {
    return respond(request.method, 400, {
      status: "error",
      message: "Please fix the highlighted fields and try again.",
      errors,
    });
  }

  try {
    const interaction = await createInteraction(values);
    return respond(request.method, 201, {
      status: "success",
      message: "Interaction created successfully.",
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
        "Sorry, the interaction could not be saved right now. Please try again later.",
      errors: {},
    });
  }
}
