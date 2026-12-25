import type { OrgSettings } from '@/lib/settings/schema'

export const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

/** `title`, `body` and `footer` are HTML: escape anything that came from people. */
export function emailLayout(settings: OrgSettings, content: { title: string; body: string; footer: string }) {
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
<body style="margin:0;padding:32px 16px;background:#f8f8f7;color:#1f2937;font:15px/1.6 -apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">
  <table role="presentation" align="center" width="100%" cellspacing="0" cellpadding="0" style="max-width:480px;margin:0 auto;border:1px solid #e5e7eb;border-radius:16px;background:#fff">
    <tr><td style="padding:28px 32px 0;font-size:18px;font-weight:800;color:${settings.branding.primary_color}">${escapeHtml(settings.branding.app_name)}</td></tr>
    <tr><td style="padding:16px 32px 28px">
      <h1 style="margin:0 0 12px;font-size:21px;line-height:1.3;color:#111827">${content.title}</h1>
      ${content.body}
    </td></tr>
    <tr><td style="padding:18px 32px;border-top:1px solid #e5e7eb;font-size:12px;color:#6b7280">${content.footer}</td></tr>
  </table>
</body>
</html>`
}
