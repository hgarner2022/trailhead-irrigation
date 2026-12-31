import { useState } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import type { PlaceSuggestion } from "@/lib/places"
import { AddressFields, addressValueOf, type AddressEdit } from "./AddressFields"
import { addressEditOf, newAddressOf } from "./address-edit"

afterEach(cleanup)
const google = (over: Partial<PlaceSuggestion> = {}): PlaceSuggestion => ({ id: "g1", label: "950 Spruce St, Louisville, CO", line1: "950 Spruce St", town: "Louisville", state: "CO", zip: "", ...over })
const edit = (over: Partial<AddressEdit> = {}): AddressEdit => ({ street: "480 Briggs St", town: "Erie", provider: async () => [google()], save: async () => ({ ok: true, data: undefined }), ...over })

function Form({ with: e }: { with: AddressEdit }) {
  const [value, setValue] = useState(() => addressValueOf(e))
  return <><AddressFields edit={e} value={value} onChange={setValue} /><output>{JSON.stringify(value)}</output></>
}
const value = () => JSON.parse(document.querySelector("output")!.textContent!)
const type = async (text: string) => {
  const box = screen.getByRole("combobox", { name: "Address" })
  await userEvent.clear(box)
  await userEvent.type(box, text)
}

describe("the address fields on real suggestions", () => {
  it("a suggestion with no ZIP is completed, and its ZIP decides the city", async () => {
    const details = vi.fn(async () => google({ zip: "80026" }))
    render(<Form with={edit({ details })} />)
    await type("950 Spruce")
    await userEvent.click(await screen.findByRole("option", { name: /950 Spruce/ }))
    await waitFor(() => expect(value()).toEqual({ street: "950 Spruce St", town: "Lafayette" }))
    expect(details).toHaveBeenCalledWith("g1")
  })
  it("a ZIP outside our cities says so once it is known", async () => {
    render(<Form with={edit({ details: async () => google({ zip: "80302" }) })} />)
    await type("950 Spruce")
    await userEvent.click(await screen.findByRole("option", { name: /950 Spruce/ }))
    await waitFor(() => expect(value().problem).toMatch(/We don't serve/))
  })
  it("asks who else is there only once the address changes, and names them", async () => {
    const onFile = vi.fn(async (street: string) => (street === "500 Briggs St" ? "Nora Neighbor" : undefined))
    render(<Form with={edit({ provider: async () => [], onFile })} />)
    await new Promise((r) => setTimeout(r, 500))
    expect(onFile).not.toHaveBeenCalled()
    await type("500 Briggs St")
    expect(await screen.findByText("Nora Neighbor is already at this address.")).toBeTruthy()
    expect(onFile).toHaveBeenCalledTimes(1)
  })
})

describe("addressEditOf", () => {
  it("is nothing without the actions or a property, and saves through properties.update", async () => {
    const updateProperty = vi.fn().mockResolvedValue({ ok: true, data: undefined })
    const whoIsAt = vi.fn().mockResolvedValue({ ok: true, data: null })
    expect(addressEditOf({ propertyId: "p", town: "Erie" }, { updateProperty })).toBeUndefined()
    expect(addressEditOf({ town: "Erie" }, { updateProperty, whoIsAt })).toBeUndefined()
    const e = addressEditOf({ propertyId: "p", street: "1 A St", town: "Erie" }, { updateProperty, whoIsAt })!
    await e.save({ address: "2 A St", town: "Erie" })
    expect(updateProperty).toHaveBeenCalledWith("p", { address: "2 A St", town: "Erie" })
    expect(await e.onFile!("2 A St", "Erie")).toBeUndefined()
    expect(whoIsAt).toHaveBeenCalledWith({ propertyId: "p" }, "2 A St", "Erie")
    // one being added starts empty, asks for the customer and saves as a new property
    const addProperty = vi.fn().mockResolvedValue({ ok: true, data: undefined })
    expect(newAddressOf("c", "Erie", { addProperty })).toBeUndefined()
    const n = newAddressOf("c", "Lafayette", { addProperty, whoIsAt })!
    expect([n.street, n.town]).toEqual(["", "Lafayette"])
    await n.onFile!("3 A St", "Lafayette")
    expect(whoIsAt).toHaveBeenLastCalledWith({ customerId: "c" }, "3 A St", "Lafayette")
    await n.save({ address: "3 A St", town: "Lafayette" })
    expect(addProperty).toHaveBeenCalledWith("c", { address: "3 A St", town: "Lafayette" }, {})
  })
})
