"use client";

import { useEffect } from "react";
import { useSession } from "@/lib/auth/client";
import { resetSync, syncSettings } from "@/lib/user-settings";

/** 로그인하면 서버의 온보딩·설정을 로컬 캐시와 맞춘다. 화면은 그리지 않는다. */
export function SettingsSync() {
  const session = useSession();
  const status = session.status;
  const userId = session.status === "authenticated" ? session.user.id : null;

  useEffect(() => {
    if (status === "authenticated" && userId) void syncSettings(userId);
    else if (status === "anonymous") resetSync();
  }, [status, userId]);

  return null;
}
