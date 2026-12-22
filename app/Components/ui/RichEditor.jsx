'use client';
// The one text box for writing with headings, lists and links: emails and product descriptions.
// Everything it needs is imported here, so it never asks another server for its styles.
import { Editor } from '@tinymce/tinymce-react';
import 'tinymce/tinymce';
import 'tinymce/models/dom/model';
import 'tinymce/themes/silver';
import 'tinymce/icons/default';
import 'tinymce/skins/ui/oxide/skin';
import 'tinymce/skins/ui/oxide/content';
import 'tinymce/skins/ui/oxide-dark/skin';
import 'tinymce/skins/ui/oxide-dark/content';
import 'tinymce/skins/content/default/content';
import 'tinymce/skins/content/dark/content';
import 'tinymce/plugins/link';
import 'tinymce/plugins/lists';
import 'tinymce/plugins/table';
import { useLook } from '../theme/BrandTheme';

export default function RichEditor({ id, value, onChange, height = 320 }) {
  const { dark } = useLook();
  return (
    <Editor
      // The look is only read when the box is made, so it is made again when the look changes.
      key={dark ? 'dark' : 'light'}
      id={id}
      value={value}
      onEditorChange={(html) => onChange?.(html)}
      init={{
        license_key: 'gpl',
        height,
        menubar: false,
        branding: false,
        promotion: false,
        elementpath: false,
        plugins: 'link lists table',
        toolbar: 'blocks | bold italic underline | bullist numlist | link table | removeformat | undo redo',
        block_formats: 'Text=p; Heading=h2; Small heading=h3; Quote=blockquote',
        skin: dark ? 'oxide-dark' : 'oxide',
        content_css: dark ? 'dark' : 'default',
        // The box behind the text is coloured with the rest of the page, in globals.css.
        content_style: `html { color-scheme: ${dark ? 'dark' : 'light'}; } body { background: transparent; font-family: system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; font-size: 15px; }`
      }}
    />
  );
}
