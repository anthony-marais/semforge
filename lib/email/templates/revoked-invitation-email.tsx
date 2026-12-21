import type * as React from "react";

import { EmailChrome, EmailText } from "./email-chrome";

export type RevokedInvitationEmailProps = {
	appName: string;
	organizationName: string;
};

function RevokedInvitationEmail({
	appName,
	organizationName,
}: RevokedInvitationEmailProps): React.JSX.Element {
	return (
		<EmailChrome
			preview={`Invitation for ${organizationName} on ${appName} revoked`}
			title="Invitation revoked"
		>
			<EmailText>Hello,</EmailText>
			<EmailText>
				Your invitation to join {organizationName} on {appName} has been
				revoked.
			</EmailText>
			<EmailText>
				If this was unexpected, ask an admin to send a new invitation.
			</EmailText>
		</EmailChrome>
	);
}

RevokedInvitationEmail.PreviewProps = {
	appName: "Semforge",
	organizationName: "Northwind SAS",
} satisfies RevokedInvitationEmailProps;

export default RevokedInvitationEmail;
export { RevokedInvitationEmail };
