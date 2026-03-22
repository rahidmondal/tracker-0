import { Db, ObjectId } from 'mongodb';
import type { Project, Membership } from '@tracker-0/shared';

/**
 * Ensures that a "General" fallback project exists for a user.
 * If it does not exist, it programmatically creates one,
 * along with an 'owner' membership role.
 *
 * @param db - The initialized MongoDB database instance
 * @param userId - The user's ID as a string
 * @returns The requested or newly-created Project
 */
export async function getOrCreateDefaultProject(db: Db, userId: string): Promise<Project<ObjectId>> {
  const projects = db.collection<Project<ObjectId>>('projects');
  const memberships = db.collection<Membership<ObjectId>>('memberships');
  const userObjectId = new ObjectId(userId);

  // Check if a General project exists for this owner
  const existingProject = await projects.findOne({
    ownerId: userObjectId,
    name: 'General',
  });

  if (existingProject) {
    return existingProject;
  }

  // Create new General project
  const newProjectDoc: Omit<Project<ObjectId>, '_id'> = {
    name: 'General',
    ownerId: userObjectId,
    authorizedDomains: [],
    createdAt: new Date().toISOString(),
  };

  const projectResult = await projects.insertOne(newProjectDoc as Project<ObjectId>);

  const finalProject: Project<ObjectId> = {
    ...newProjectDoc,
    _id: projectResult.insertedId,
  };

  // Assign ownership membership
  const membershipDoc: Omit<Membership<ObjectId>, '_id'> = {
    projectId: projectResult.insertedId,
    userId: userObjectId,
    role: 'owner',
    createdAt: new Date().toISOString(),
  };

  await memberships.insertOne(membershipDoc as Membership<ObjectId>);

  return finalProject;
}
