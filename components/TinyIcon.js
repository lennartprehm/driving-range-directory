export default function TinyIcon({ kind, title = "", className = "" }) {
  const icon = getIcon(kind)

  return (
    <span className={`tiny-icon ${className}`.trim()} aria-hidden={title ? undefined : true} title={title || undefined}>
      <svg viewBox="0 0 16 16" focusable="false">
        <path d={icon.path} />
      </svg>
    </span>
  )
}

function getIcon(kind) {
  const icons = {
    access: { path: "M8 8.1a2.6 2.6 0 1 0 0-5.2 2.6 2.6 0 0 0 0 5.2Zm0 1.4c-2.6 0-4.7 1.3-4.7 2.8v.8h9.4v-.8c0-1.5-2.1-2.8-4.7-2.8Z" },
    rangeType: { path: "M2.1 4.1h11.8v2.1H2.1V4.1Zm0 3.8h11.8V10H2.1V7.9Zm0 3.8h11.8v2.1H2.1v-2.1Z" },
    bays: { path: "M2 2h4v4H2V2Zm4 4h4v4H6V6Zm4-4h4v4h-4V2ZM2 10h4v4H2v-4Zm8 0h4v4h-4v-4Z" },
    booking: { path: "M5 1.6h1.4v1.3H9.6V1.6H11v1.3h2A1.8 1.8 0 0 1 14.8 4.7v8.6A1.8 1.8 0 0 1 13 15.1H3A1.8 1.8 0 0 1 1.2 13.3V4.7A1.8 1.8 0 0 1 3 2.9h2V1.6Zm8.4 4H2.6v7.7a.4.4 0 0 0 .4.4h10a.4.4 0 0 0 .4-.4V5.6Z" },
    lighting: { path: "M8 1.4a4.4 4.4 0 0 0-2.8 7.9c.5.4.8 1 .9 1.6h3.8c.1-.7.4-1.2.9-1.6A4.4 4.4 0 0 0 8 1.4Zm-1.7 10.9h3.4v1H6.3v-1Zm.5 1.9h2.4v.4a1.2 1.2 0 1 1-2.4 0v-.4Z" },
    tracer: { path: "M8 2a6 6 0 1 0 6 6h-1.6A4.4 4.4 0 1 1 8 3.6V2Zm0 3.1A2.9 2.9 0 1 0 10.9 8h-1.4A1.5 1.5 0 1 1 8 6.5V5.1Z" },
    mapped: { path: "M8 1.3c-2.5 0-4.5 2-4.5 4.5C3.5 9 8 14.7 8 14.7S12.5 9 12.5 5.8c0-2.5-2-4.5-4.5-4.5Zm0 6.2a1.8 1.8 0 1 1 0-3.6 1.8 1.8 0 0 1 0 3.6Z" },
    rental: { path: "M11.8 2.1a1.3 1.3 0 0 1 1.2 1.8l-2.5 6.5.8 3.4h-1.6l-.7-2.8-1.5-.6.6-1.4 1.4.6 2-5.1L8.9 5 4.7 13.9H3.1L8 3.5c.2-.4.6-.7 1.1-.8l2.7-.6Z" },
    hours: { path: "M8 1.2a6.8 6.8 0 1 0 0 13.6A6.8 6.8 0 0 0 8 1.2Zm.7 3.1v3.3l2.6 1.4-.7 1.2-3.3-1.8V4.3h1.4Z" },
    pricing: { path: "M7.9 1.5h1.3V3h1.9v1.4H9.2v2h1.9v1.4H9.2V13h-1.3v-1.5H5.1v-1.4h2.8v-2H5.1V6.7h2.8v-2H5.1V3h2.8V1.5Z" },
    phone: { path: "M5 2.2h1.9l1 2.5-1.1 1.2c.5 1 1.2 1.8 2.2 2.3l1.2-1.2 2.5 1V10c0 .6-.4 1.1-1 1.2a6.8 6.8 0 0 1-7-7c0-.6.5-1 1.2-1Z" },
    email: { path: "M2 3.3h12a1 1 0 0 1 1 1v7.4a1 1 0 0 1-1 1H2a1 1 0 0 1-1-1V4.3a1 1 0 0 1 1-1Zm0 1.5V5l6 3.6L14 5v-.2H2Zm12 2-5.6 3.4a.8.8 0 0 1-.8 0L2 6.8v4.4h12V6.8Z" },
    postcode: { path: "M8 1.3c-2.5 0-4.5 2-4.5 4.5 0 3.2 4.5 8.9 4.5 8.9s4.5-5.7 4.5-8.9c0-2.5-2-4.5-4.5-4.5Zm0 2.4a1.9 1.9 0 1 1 0 3.8 1.9 1.9 0 0 1 0-3.8Z" },
    source: { path: "M8 1.2 1.6 3.6V8c0 3.6 2.5 5.8 6.4 6.8 4-1 6.4-3.2 6.4-6.8V3.6L8 1.2Zm0 2 4.8 1.8V8c0 2.6-1.7 4.3-4.8 5.2C4.9 12.3 3.2 10.6 3.2 8V5L8 3.2Z" }
  }

  return icons[kind] || { path: "M2 2h12v12H2z" }
}
