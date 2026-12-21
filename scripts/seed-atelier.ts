import { prisma } from "../lib/db/prisma";

async function main() {
	await prisma.dataPlane.upsert({
		where: { slug: "atelier" },
		create: {
			slug: "atelier",
			baseUrl: process.env.PLANE_API_URL ?? "http://localhost:8080",
			placement: "atelier",
		},
		update: {
			baseUrl: process.env.PLANE_API_URL ?? "http://localhost:8080",
		},
	});
}

main()
	.then(async () => {
		await prisma.$disconnect();
	})
	.catch(async (error) => {
		console.error(error);
		await prisma.$disconnect();
		process.exit(1);
	});
