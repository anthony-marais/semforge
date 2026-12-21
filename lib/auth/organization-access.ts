import {
	adminAc,
	defaultAc,
	memberAc,
	ownerAc,
} from "better-auth/plugins/organization/access";

export const integratorAc = defaultAc.newRole({
	organization: [],
	member: [],
	invitation: [],
	team: [],
	ac: ["read"],
});

export const readerAc = defaultAc.newRole({
	organization: [],
	member: [],
	invitation: [],
	team: [],
	ac: ["read"],
});

export const organizationAccessRoles = {
	owner: ownerAc,
	admin: adminAc,
	integrator: integratorAc,
	reader: readerAc,
	member: memberAc,
};
