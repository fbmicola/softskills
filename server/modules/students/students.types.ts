export interface Student {
  id: string;
  groupId: string;
  firstName: string;
  lastName: string;
  email: string | null;
  birthDate: string | null;
  locality: string | null;
  postalAddress: string | null;
  hasPhoto: boolean;
  promotes: boolean;
}

export interface StudentPhoto {
  bytes: Buffer;
  mime: string;
}
