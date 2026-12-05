declare module 'jstat' {
  export interface JStatNormal {
    pdf(x: number, mean: number, std: number): number;
    cdf(x: number, mean: number, std: number): number;
    inv(p: number, mean: number, std: number): number;
  }

  export interface JStatStudentT {
    pdf(x: number, dof: number): number;
    cdf(x: number, dof: number): number;
    inv(p: number, dof: number): number;
  }

  export interface JStatStatic {
    normal: JStatNormal;
    studentt: JStatStudentT;
  }

  export const jStat: JStatStatic;
  export default jStat;
}
