interface Disposable {
  dispose(): void;
}

export class Owned {
  private readonly items = new Set<Disposable>();

  keep<Item extends Disposable>(item: Item): Item {
    this.items.add(item);
    return item;
  }

  dispose(): void {
    for (const item of this.items) item.dispose();
    this.items.clear();
  }
}
