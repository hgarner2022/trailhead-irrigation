"use client"

import { googlePlaces } from "@/lib/places/google"
import { saveProfile } from "../(shell)/profile-actions"
import { addTimeOff, withdrawTimeOff } from "../(shell)/time-off-actions"
import { ProfileScreen, type ProfileActions, type ProfileScreenProps } from "./design/profile/ProfileScreen"

const actions: ProfileActions = { save: saveProfile, ask: addTimeOff, withdraw: withdrawTimeOff }

/** The reviewed Profile page over the app's actions. */
export function ProfileLive(props: Pick<ProfileScreenProps, "me" | "requests" | "today">) {
  return <ProfileScreen {...props} actions={actions} places={googlePlaces} />
}
