"use client";

import { createContext, useCallback, useContext, useMemo, type ReactNode } from "react";
import type { Tag } from "./tags";

const TagNamesContext = createContext<ReadonlyMap<string, string>>(new Map());

/** 서버에서 받은 Tag[](getTags)를 넘기면 하위에서 useTagNames()로 slug → 한글 이름을 찾는다. */
export function TagNamesProvider({ tags, children }: { tags: Tag[]; children: ReactNode }) {
  const names = useMemo(() => new Map(tags.map((t) => [t.slug, t.name])), [tags]);
  return <TagNamesContext.Provider value={names}>{children}</TagNamesContext.Provider>;
}

/** slug → 표시 이름. 모르는 slug(또는 provider 밖)면 slug 그대로. */
export function useTagNames(): (slug: string) => string {
  const names = useContext(TagNamesContext);
  return useCallback((slug: string) => names.get(slug) ?? slug, [names]);
}
