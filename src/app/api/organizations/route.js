import { NextResponse } from "next/server";
import {
  createOrganization,
  listOrganizations,
  logApiRequest,
} from "@/lib/networking";
import {
  normalizeOrganizationValues,
  validateOrganizationFields,
} from "@/lib/organizations-constants";

const ENDPOINT = "/api/organizations";

function respond(method, status, payload) {
  logApiRequest(method, ENDPOINT, status);
  return NextResponse.json(payload, { status });
}

export async function GET(request) {
  try {
    const organizations = await listOrganizations();
    return respond(request.method, 200, {
      status: "success",
      organizations,
    });
  } catch {
    return respond(request.method, 500, {
      status: "error",
      message:
        "Organizations could not be read right now. Please try again later.",
      organizations: [],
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

  const values = normalizeOrganizationValues(body);
  const errors = validateOrganizationFields(values.name, values.industry);
  if (Object.keys(errors).length > 0) {
    return respond(request.method, 400, {
      status: "error",
      message: "Please fix the highlighted fields and try again.",
      errors,
    });
  }

  try {
    const organization = await createOrganization(values);
    return respond(request.method, 201, {
      status: "success",
      message: "Organization created successfully.",
      organization,
    });
  } catch (error) {
    if (error?.code === "P2002") {
      return respond(request.method, 409, {
        status: "error",
        message:
          "An organization with this name already exists. Select it from the list instead of creating a duplicate.",
        errors: {
          name: "An organization with this name already exists.",
        },
      });
    }
    return respond(request.method, 500, {
      status: "error",
      message:
        "Sorry, the organization could not be saved right now. Please try again later.",
      errors: {},
    });
  }
}
