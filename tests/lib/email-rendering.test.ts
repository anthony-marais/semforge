import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/email/resend", () => ({ sendEmail: vi.fn() }));

import {
	sendOrganizationInvitationEmail,
	sendPasswordResetEmail,
	sendVerifyEmailAddressEmail,
} from "@/lib/email/emails";
import { sendEmail } from "@/lib/email/resend";

const sendEmailMock = vi.mocked(sendEmail);

describe.sequential("transactional email rendering", () => {
	beforeEach(() => vi.clearAllMocks());

	it("renders email verification in HTML and plain text", async () => {
		await sendVerifyEmailAddressEmail({
			recipient: "ada@example.com",
			name: "Ada",
			verificationLink: "https://example.com/verify/abc123",
		});

		expect(sendEmailMock).toHaveBeenCalledOnce();
		const email = sendEmailMock.mock.calls[0]![0];
		expect(email).toMatchObject({
			recipient: "ada@example.com",
			subject: "Verify email address",
		});
		expect(email.html).toContain("https://example.com/verify/abc123");
		expect(email.text).toContain("https://example.com/verify/abc123");
	});

	it("renders password reset in HTML and plain text", async () => {
		await sendPasswordResetEmail({
			recipient: "ada@example.com",
			appName: "Acme",
			name: "Ada",
			resetPasswordLink: "https://example.com/reset/abc123",
		});

		const email = sendEmailMock.mock.calls[0]![0];
		expect(email.subject).toBe("Reset password instructions");
		expect(email.html).toContain("https://example.com/reset/abc123");
		expect(email.text).toContain("https://example.com/reset/abc123");
	});

	it("renders an organization invitation in HTML and plain text", async () => {
		await sendOrganizationInvitationEmail({
			recipient: "ada@example.com",
			appName: "Acme",
			invitedByName: "Grace",
			invitedByEmail: "grace@example.com",
			organizationName: "Example Team",
			inviteLink: "https://example.com/invite/abc123",
		});

		const email = sendEmailMock.mock.calls[0]![0];
		expect(email.subject).toBe("Organization invitation");
		expect(email.html).toContain("https://example.com/invite/abc123");
		expect(email.text).toContain("https://example.com/invite/abc123");
	});
});
