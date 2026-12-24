/** Saves a file that was fetched, as if the person had clicked a link to it. */
export function saveFile(blob, name) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  // Some browsers start reading the file a moment after the click.
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
