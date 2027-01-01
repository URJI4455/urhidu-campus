export function mountBusinessEditor(host: HTMLElement, save: (data: FormData) => Promise<void>) {
  host.innerHTML = `<form>
    <h2>Business profile</h2>
    <label>Business name <input name="name" required></label>
    <label>Shareable slug <input name="slug" required></label>
    <label>Category <select name="category"><option value="barbershop">Barbershop</option><option value="printing">Printing</option></select></label>
    <label>Location <input name="location"></label>
    <label>Description <textarea name="description"></textarea></label>
    <label>Hours <input name="hours"></label>
    <label>Contact <input name="contact"></label>
    <label><input type="checkbox" name="published"> Published</label>
    <button type="submit">Save profile</button><p role="status"></p>
  </form>`;
  const form = host.querySelector("form")!;
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const status = form.querySelector("[role=status]")!;
    try {
      await save(new FormData(form));
      status.textContent = "Profile saved.";
    } catch {
      status.textContent = "Profile could not be saved.";
    }
  });
}
