import type * as React from "react";

import { EmailAction, EmailChrome, EmailLink, EmailText } from "./email-chrome";

export type OrganizationInvitationEmailProps = {
	appName: string;
	invitedByName: string;
	invitedByEmail: string;
	organizationName: string;
	inviteLink: string;
};

function OrganizationInvitationEmail({
	appName,
	invitedByName,
	invitedByEmail,
	organizationName,
	inviteLink,
}: OrganizationInvitationEmailProps): React.JSX.Element {
	return (
		<EmailChrome
			preview={`Join ${organizationName} on ${appName}`}
			title={`Join ${organizationName}`}
		>
			<EmailText>Hello,</EmailText>
			<EmailText>
				{invitedByName} ({invitedByEmail}) invited you to join{" "}
				{organizationName} on {appName}.
			</EmailText>
			<EmailAction href={inviteLink} label="Accept invitation" />
			<EmailLink href={inviteLink} />
			<EmailText>
				If you were not expecting this invitation, you can ignore this email.
			</EmailText>
		</EmailChrome>
	);
}

OrganizationInvitationEmail.PreviewProps = {
	appName: "Semforge",
	invitedByName: "Alex Martin",
	invitedByEmail: "alex@example.com",
	organizationName: "Northwind SAS",
	inviteLink: "https://example.com/invitations/request/demo",
} satisfies OrganizationInvitationEmailProps;

export default OrganizationInvitationEmail;
export { OrganizationInvitationEmail };
