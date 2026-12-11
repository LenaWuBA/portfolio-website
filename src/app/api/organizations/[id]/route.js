import { NextResponse } from "next/server";
import {
  deleteOrganization,
  getOrganizationById,
  logApiRequest,
  updateOrganization,
} from "@/lib/networking";
import {
  normalizeOrganizationValues,
  validateOrganizationFields,
} from "@/lib/organizations-constants";

const ENDPOINT = "/api/organizations/:id";

function respond(method, status, payload) {
  logApiRequest(method, ENDPOINT, status);
  return NextResponse.json(payload, { status });
}

function invalidIdResponse(method) {
  return respond(method, 400, {
    status: "error",
    message: "A valid organization id is required.",
    errors: {},
  });
}

function notFoundResponse(method) {
  return respond(method, 404, {
    status: "error",
    message: "Organization not found.",
    errors: {},
  });
}

export async function GET(request, { params }) {
  const { id } = await params;
  if (!id) {
    return invalidIdResponse(request.method);
  }

  try {
    const organization = await getOrganizationById(id);
    if (!organization) {
      return notFoundResponse(request.method);
    }
    return respond(request.method, 200, {
      status: "success",
      organization,
    });
  } catch {
    return respond(request.method, 500, {
      status: "error",
      message:
        "Organization could not be read right now. Please try again later.",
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
    const organization = await updateOrganization(id, values);
    if (!organization) {
      return notFoundResponse(request.method);
    }
    return respond(request.method, 200, {
      status: "success",
      message: "Organization updated successfully.",
      organization,
    });
  } catch (error) {
    if (error?.code === "P2002") {
      return respond(request.method, 409, {
        status: "error",
        message: "An organization with this name already exists.",
        errors: {
          name: "An organization with this name already exists.",
        },
      });
    }
    return respond(request.method, 500, {
      status: "error",
      message:
        "Sorry, the organization could not be updated right now. Please try again later.",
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
    return respond(request.method, 400, {
      status: "error",
      message: "Request body must be valid JSON.",
      errors: {},
    });
  }

  try {
    const existing = await getOrganizationById(id);
    if (!existing) {
      return notFoundResponse(request.method);
    }

    const merged = normalizeOrganizationValues({
      name: body?.name ?? existing.name,
      industry: body?.industry ?? existing.industry,
    });

    const errors = validateOrganizationFields(merged.name, merged.industry);
    if (Object.keys(errors).length > 0) {
      return respond(request.method, 400, {
        status: "error",
        message: "Please fix the highlighted fields and try again.",
        errors,
      });
    }

    const organization = await updateOrganization(id, merged);
    return respond(request.method, 200, {
      status: "success",
      message: "Organization updated successfully.",
      organization,
    });
  } catch (error) {
    if (error?.code === "P2002") {
      return respond(request.method, 409, {
        status: "error",
        message: "An organization with this name already exists.",
        errors: {
          name: "An organization with this name already exists.",
        },
      });
    }
    return respond(request.method, 500, {
      status: "error",
      message:
        "Sorry, the organization could not be updated right now. Please try again later.",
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
    const deleted = await deleteOrganization(id);
    if (!deleted) {
      return notFoundResponse(request.method);
    }
    return respond(request.method, 200, {
      status: "success",
      message:
        "Organization deleted successfully. Its contacts were kept and now have no organization.",
    });
  } catch {
    return respond(request.method, 500, {
      status: "error",
      message:
        "Sorry, the organization could not be deleted right now. Please try again later.",
      errors: {},
    });
  }
}
