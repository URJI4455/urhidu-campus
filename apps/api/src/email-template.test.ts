import { describe, expect, it } from "vitest";
import { renderTransactionalEmail } from "./email-template.js";

describe("renderTransactionalEmail", () => {
  it("renders the Campus identity, subject, preheader, and company footer", () => {
    const message = renderTransactionalEmail(
      "Verify your Campus email",
      "<p>Confirm your email.</p>",
      "One last step to access Campus",
    );
    expect(message.html).toContain("<title>Verify your Campus email</title>");
    expect(message.html).toContain(">URHIDU</span>");
    expect(message.html).toContain(">Campus</span>");
    expect(message.html).toContain("https://campus.urhidu.com/campus-mark.png");
    expect(message.html).toContain("URHIDU Technologies");
    expect(message.html).toContain("One last step to access Campus");
    expect(message.text).toContain("Confirm your email.");
  });

  it("preserves message copy and action destination with inline button styles", () => {
    const url = "https://campus.urhidu.com/?verify=abc%2B123";
    const message = renderTransactionalEmail(
      "Verify",
      `<p>Confirm your email to continue.</p><p><a href="${url}">Verify email</a></p>`,
    );
    expect(message.html).toContain("Confirm your email to continue.");
    expect(message.html).toContain(`href="${url}"`);
    expect(message.html).toContain("background:#0878F9;color:#ffffff");
    expect(message.text).toContain(`Verify email (${url})`);
  });

  it("escapes subject and preheader values", () => {
    const message = renderTransactionalEmail(
      'Campus <welcome> & "hello"',
      "<p>Welcome.</p>",
      "<script>bad()</script> & ready",
    );
    expect(message.html).toContain(
      "<title>Campus &lt;welcome&gt; &amp; &quot;hello&quot;</title>",
    );
    expect(message.html).toContain(
      "&lt;script&gt;bad()&lt;/script&gt; &amp; ready",
    );
  });

  it("removes executable body markup and unsafe link targets", () => {
    const message = renderTransactionalEmail(
      "Notice",
      '<p onclick="alert(1)">Hello<script>alert("secret")</script></p><a href="javascript:alert(1)">unsafe action</a><img src="data:text/html,bad" onerror="alert(1)">',
    );
    expect(message.html).not.toContain("<script");
    expect(message.html).not.toContain("onclick=");
    expect(message.html).not.toContain("onerror=");
    expect(message.html).not.toContain("javascript:");
    expect(message.text).not.toContain("secret");
    expect(message.text).toContain("unsafe action");
  });

  it("keeps notification copy, decodes entities, and provides useful plain text", () => {
    const message = renderTransactionalEmail(
      "Restriction",
      "<h2>Account update</h2><p>A &amp; B &#39;notice&#39;.</p><ul><li>Review your account.</li></ul>",
    );
    expect(message.html).toContain("Account update");
    expect(message.html).toContain("A &amp; B &#39;notice&#39;.");
    expect(message.text).toContain("Account update");
    expect(message.text).toContain("A & B 'notice'.");
    expect(message.text).toContain("• Review your account.");
  });

  it("supports optional empty content and unicode characters", () => {
    const message = renderTransactionalEmail("Campus • update", "");
    expect(message.html).toContain("Campus • update");
    expect(message.html).toContain('<td class="email-content"');
    expect(message.text).toBe("");
  });
});
