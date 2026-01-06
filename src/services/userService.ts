import { User } from "../types";

/**
 * Mock user data store
 */
const mockUsers: Record<number, User> = {
  1: { id: 1, name: "Test User1", email: "testuser1@example.com" },
  2: { id: 2, name: "Test User2", email: "testuser2@example.com" },
  3: { id: 3, name: "Test User3", email: "testuser3@example.com" },
};

/**
 * Simulate database call with 200ms delay
 */
export async function fetchUserFromDB(userId: number): Promise<User> {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      const user = mockUsers[userId];
      if (user) {
        resolve(user);
      } else {
        reject(new Error(`User with ID ${userId} not found`));
      }
    }, 200);
  });
}

/**
 * Get user by ID from mock data
 */
export function getUserById(userId: number): User | undefined {
  return mockUsers[userId];
}

/**
 * Get all users
 */
export function getAllUsers(): User[] {
  return Object.values(mockUsers);
}

/**
 * Create a new user
 */
export function createUser(name: string, email: string): User {
  const newId = Math.max(...Object.keys(mockUsers).map(Number)) + 1;
  const newUser: User = {
    id: newId,
    name,
    email,
  };
  mockUsers[newId] = newUser;
  return newUser;
}

/**
 * Check if user exists
 */
export function userExists(userId: number): boolean {
  return userId in mockUsers;
}

