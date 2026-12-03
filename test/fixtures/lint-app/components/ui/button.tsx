"use client"
import { cva } from "class-variance-authority"
const buttonVariants = cva("inline-flex rounded-md", { variants: { variant: { default: "bg-primary hover:bg-primary/90", outline: "border" }, size: { sm: "h-8", lg: "h-11" } } })
export interface ButtonProps { variant?: "default"|"outline"; size?: "sm"|"lg"; asChild?: boolean }
export function Button(props: ButtonProps){ return <button className="inline-flex"/> }
