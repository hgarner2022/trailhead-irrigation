import { describe, expect, it } from "vitest"
import { DEFAULT_SERVICE_AREA_DETAILS as area } from "@/lib/settings/service-area"
import { splitTypedAddress } from "./typed-address"

describe("splitTypedAddress", () => {
  it.each([
    ["200 Spruce Ct, Lafayette, CO 80026", { street: "200 Spruce Ct", town: "Lafayette", zip: "80026" }],
    ["88 Briggs Street, Erie, CO 80516", { street: "88 Briggs Street", town: "Erie", zip: "80516" }],
    ["14 Elm St longmont", { street: "14 Elm St", town: "Longmont", zip: null }],
    ["14 Elm St, Louisville, Colorado", { street: "14 Elm St", town: "Louisville", zip: null }],
    ["14 Elm St 80516-1234", { street: "14 Elm St", town: "Erie", zip: "80516" }],
  ])("%s", (typed, read) => expect(splitTypedAddress(typed, area)).toEqual(read))
  it.each(["12 Oak St, Denver, CO 80202", "480 Briggs St", "12 Erie Way", "I will call you", ""])("leaves %j as typed", (typed) => expect(splitTypedAddress(typed, area)).toEqual({ street: typed, town: null, zip: null }))
  it("reads the town of an address with no street number and keeps its words", () => expect(splitTypedAddress("Erie, CO 80516", area)).toEqual({ street: "Erie, CO 80516", town: "Erie", zip: "80516" }))
})
