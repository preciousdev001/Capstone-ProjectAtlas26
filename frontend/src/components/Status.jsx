// loading msg
export function Loading({ text = "Loading..." }) {
  return <p role="status">{text}</p>;
}

// error msg
export function ErrorMessage({ message }) {
  if (!messaage) return null;
  return <p role="alert">{message}</p>;
}
