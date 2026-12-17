// Small cell parts the Reports prototype tables share.

/** a short label a cell carries only on a phone, where the grid is cards and no column header says what the figure is */
export const PhoneLabel = ({ children }: { children: string }) => <span className="mr-1 text-muted-foreground md:hidden">{children}</span>

/** the first cell of a row that is not a record (a month, a service, a town): plain text, a step heavier */
export const RowName = ({ children }: { children: string }) => <span className="whitespace-nowrap font-medium text-foreground">{children}</span>
