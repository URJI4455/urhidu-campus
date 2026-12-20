import { describe, expect, it } from "vitest";
import { renderTransactionalEmail } from "./email-template.js";

describe("renderTransactionalEmail", () => {
  it("wraps existing message content in the Campus email layout", () => {
    const message = renderTransactionalEmail(
      "Verify your Campus email",
      '<p>Confirm your email to continue.</p><p><a href="https://campus.urhidu.com/verify?token=abc">Verify email</a></p>',
    );

    expect(message.html).toContain("<title>Verify your Campus email</title>");
    expect(message.html).toContain(">Campus</span>");
    expect(message.html).toContain("Confirm your email to continue.");
    expect(message.html).toContain("https://campus.urhidu.com/verify?token=abc");
    expect(message.text).toContain("Confirm your email to continue.");
    expect(message.text).toContain("Verify email (https://campus.urhidu.com/verify?token=abc)");
  });

  it("escapes the subject before inserting it into the HTML document", () => {
    const message = renderTransactionalEmail(
      'Campus <welcome> & "hello"',
      "<p>Welcome.</p>",
    );

    expect(message.html).toContain(
      "<title>Campus &lt;welcome&gt; &amp; &quot;hello&quot;</title>",
    );
  });
});
