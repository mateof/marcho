export class ScreenStack<Id extends string> {
  private readonly open: Id[] = [];

  get current(): Id | null {
    return this.open.at(-1) ?? null;
  }

  has(id: Id): boolean {
    return this.open.includes(id);
  }

  reset(...ids: Id[]): void {
    this.open.splice(0, this.open.length, ...ids);
  }

  push(id: Id): void {
    if (!this.has(id)) this.open.push(id);
  }

  pop(): Id | null {
    return this.open.length > 1 ? (this.open.pop() ?? null) : null;
  }
}
