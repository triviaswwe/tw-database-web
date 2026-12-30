// components/InlineEntityList.js
import React from "react";
import Link from "next/link";
import FlagWithName from "./FlagWithName";

export default function InlineEntityList({
  items = [],
  basePath = "",
  getHref,
  prefix = "",
  suffix = "",
  useAmpersand = true,
  showFlags = true,
  linkClassName = "text-blue-600 dark:text-sky-400 hover:underline",
  ampersandClassName = "mr-1",
}) {
  const n = items.length;
  if (n === 0) return null;

  return items.map((item, idx) => {
    const isFirst = idx === 0;
    const isLast = idx === n - 1;
    const needsAmpersand = useAmpersand && n > 1 && isLast;
    const needsComma = useAmpersand ? idx < n - 2 : idx < n - 1;

    return (
      <React.Fragment key={item.key ?? `${item.id}_${idx}`}>
        <span className="inline-flex items-center whitespace-nowrap">
          {isFirst && prefix && <span>{prefix}</span>}
          {needsAmpersand && <span className={ampersandClassName}>&amp;</span>}
          <Link
            href={getHref ? getHref(item) : `${basePath}/${item.id}`}
            className={linkClassName}
          >
            {showFlags ? (
              <FlagWithName code={item.country} name={item.name} />
            ) : (
              item.name
            )}
          </Link>
          {needsComma && <span>,</span>}
          {isLast && suffix && <span>{suffix}</span>}
        </span>
        {!isLast && " "}
      </React.Fragment>
    );
  });
}
