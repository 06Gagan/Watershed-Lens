namespace Junction {
  export const heights = [[18,10,5,11],[18,7,4,10],[13,3,3,8],[8,0,3,7]];
  export const cells = D8.route(heights);
  export const flow = D8.accumulate(cells);
  export const nameOf = (i: number) => 'ABCD'[Math.floor(i / 4)]! + (i % 4 + 1);

  function trace(start: number) {
    const path: string[] = [];
    for (let i = start; i >= 0; i = cells[i]!.receiver?.index ?? -1) path.push(nameOf(i));
    return path;
  }
  export const paths = [trace(1), trace(4)];
  export const branches = paths.map(path => path.find(id => id === 'B2' || id === 'B3')!);
  export const meeting = paths[0]!.find(id => paths[1]!.includes(id))!;
  const expected = paths[0]!.slice(0, paths[0]!.indexOf(branches[0]!) + 1);

  const parse = (route: string) => route.trim().toUpperCase().split(/[\s,→>\-]+/);
  export function validRoute(route: string) {
    return parse(route).every(id => /^[A-D][1-4]$/.test(id));
  }
  export function grade(a: string, b: string, both: string, route: string, reason: string) {
    const steps = parse(route);
    return {
      first: a === branches[0], second: b === branches[1], combined: both === meeting,
      path: steps.length === expected.length && steps.every((id,i) => id === expected[i]),
      reason: reason === 'paths'
    };
  }

  // Leaving the map discards inputs. Exposure and first results last for this page only.
  export class Session {
    private exposed = false;
    first?: ReturnType<typeof grade>;
    locked = false;
    get practice() { return this.exposed; }
    hint() { this.exposed = true; }
    clear() { this.locked = false; }
    submit(...answers: Parameters<typeof grade>) {
      if (this.locked || answers.some(s => !s.trim()) || !validRoute(answers[3])) return;
      const result = grade(...answers);
      if (!this.exposed) this.first = Object.freeze(result);
      this.exposed = this.locked = true;
      return result;
    }
  }
}
