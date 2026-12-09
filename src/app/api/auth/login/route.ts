import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { User } from "@/models/User";
import { attachSessionCookie, verifyPassword } from "@/lib/auth";
import { apiError } from "@/lib/billing";

export async function POST(req: NextRequest) {
  try {
    await connectDB();
    const body = await req.json();

    const email = body.email?.trim().toLowerCase();
    const password = String(body.password || "");

    if (!email || !password) {
      return apiError("Email and password are required.", 400);
    }

    const user = await User.findOne({ email }).select("+passwordHash");
    if (!user) {
      return apiError("Invalid email or password.", 401);
    }

    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) {
      return apiError("Invalid email or password.", 401);
    }

    const sessionUser = {
      userId: String(user._id),
      name: user.name,
      email: user.email,
      role: user.role,
    };

    const isSecure =
      req.headers.get("x-forwarded-proto") === "https" ||
      req.nextUrl.protocol === "https:";
    const res = NextResponse.json({ user: sessionUser });
    return attachSessionCookie(res, sessionUser, isSecure);
  } catch (error) {
    console.error("POST /api/auth/login error:", error);
    return apiError("Failed to sign in", 500);
  }
}
