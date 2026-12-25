---
title: "How Long Will an EV Last?"
subtitle: "MOSFET Lifetime Modeling - MSc Thesis w/ Ferrari"
date: 2024-10-17T10:00:00+02:00
lastmod: 2026-12-13T12:00:00+01:00
draft: false

authorLink: "https://mtotaro.com/about"
description: "MOSFET Lifetime Modeling - MSc Thesis w/ Ferrari"
license: "©2026 Matteo Totaro"

tags: [ "Thermal Network", "Electro-Thermal Analogy", "Lifetime Modeling", "Empirical Lifetime Model" ,"Miner's Rule", "Coffin-Manson", "Arrhenius Equation" ,"Power Cycling" ,"Failure Physics", "Norris-Landzberg"]

categories:
hiddenFromHomePage: false

featuredImage: ""
featuredImagePreview: "/images/projects/xev_cover.svg"
cover: "/images/projects/xev_cover.svg"

lightgallery: true
math:
  enable: true
linkToMarkdown: false
share:
  enable: false
---

How long will the power electronics of a hybrid or electric Ferrari last, if you know how the car is driven? That was the question of my master's thesis. This post is a short version of the answer, with an example you can run yourself.

> **Made with the help of Claude.** The thesis and its MATLAB model are my own work, done at Ferrari in 2024. The Python version, the example, the charts and the text of this post were written together with Claude, Anthropic's AI assistant.

- **The thesis**: [Totaro_Matteo_MastersThesis.pdf](https://github.com/matteototaro/Fatigue-Analysis-SiC-Power-Module/blob/main/Totaro_Matteo_MastersThesis.pdf)
- **The Python version**: [sic-thermal-lifetime](https://github.com/matteototaro/sic-thermal-lifetime)

The original MATLAB code belongs to Ferrari and I can't share it. The Python version follows the same method, but uses only numbers from a public datasheet and made-up drives.

**Table of contents**

- [The problem](#the-problem)
- [The model in short](#the-model-in-short)
- [Step by step](#step-by-step)
- [Example: three drives](#example-three-drives)
- [Try it](#try-it)
- [References](#references)

## The problem

The traction inverter turns the battery's direct current into the alternating current that drives the motor. Inside it, silicon carbide (SiC) MOSFETs switch thousands of times per second. They heat up when you accelerate and cool down when you lift off.

That up and down is what kills them. The layers of a power module expand by different amounts when they get hot, so every temperature swing puts stress on solder joints and bond wires. After enough swings something cracks or lifts, and the module fails. It is fatigue, like bending a paper clip back and forth.

There is one more difficulty: the temperature that matters, the one of the chip itself (the *junction temperature*, $T_j$), is hidden inside the package. The model has to calculate it from electrical data.

## The model in short

1. **From the drive to the temperature.** Voltage, current and switching frequency give the power lost as heat; a thermal model of the module turns that heat into junction temperature.
2. **From the temperature to the cycles.** The rainflow algorithm splits the temperature history into single heating and cooling cycles: how many, how large, how long.
3. **From the cycles to the lifetime.** Each cycle uses up a bit of the module's life, depending on its size. Adding up all the bits gives the lifetime.

<div class="figure-narrow">

{{< gallery-image
    src="/images/projects/sic_model_flow.svg"
    width="720"
    height="1060"
    title="The model, from the drive to the lifetime"
    caption="The whole chain, from the drive to the lifetime." >}}

</div>

## Step by step

### 1. Heat

A MOSFET wastes power in two ways. **Conduction losses**, when current flows through its resistance:

$$P_{\text{cond}} = I_{\text{rms}}^2 \cdot R_{DS,on}(T_j)$$

and **switching losses**, every time it turns on and off:

$$P_{\text{sw}} = (E_{on}(T_j) + E_{off}(T_j)) \cdot f_{sw}$$

Both grow with temperature. For the module in the example, $R_{DS,on}$ goes from 2.75 mΩ at 25 °C to 4.55 mΩ at 150 °C: 65% more. So a hotter chip wastes more power, which makes it hotter still. The model computes the losses of each time step with the temperature of the step before, and the steps are short enough (10 ms) for that small delay not to matter.

### 2. Temperature

Heat flows from the chip to the coolant through several layers of material. Each layer resists the flow a little and stores a little heat, exactly like a resistor and a capacitor in a circuit. This is the **electro-thermal analogy**:

| Thermal | Electrical |
|---|---|
| Temperature difference $\Delta T$ | Voltage $V$ |
| Heat flow $Q$ | Current $I$ |
| Thermal resistance $R_{th}$ | Resistance $R$ |
| Thermal capacitance $C_{th}$ | Capacitance $C$ |

For one layer:

$$C_{th} \frac{dT}{dt} = Q_{in} - \frac{T - T_{next}}{R_{th}}$$

The Python model chains four of these layers and solves them together, with the exact solution for each time step instead of an approximation.

### 3. Cycles

A real temperature trace is messy: small ripples sit on top of large swings. The **rainflow algorithm** (ASTM E1049) untangles it into separate cycles. For each one I keep three numbers:

- how large the swing is, $\Delta T_j$;
- how hot it gets, $T_{j,max}$;
- how long the heating lasts, $t_{on}$.

{{< gallery-image
    src="/images/projects/sic_rainflow_matrix.png"
    title="Rainflow count of three drives"
    caption="The three drives of the example after the count. Each bar is a group of similar cycles: the further right, the larger the swing." >}}

In the Python version a drive is a lap repeated over and over, so the result does not depend on where the recording starts. The warm-up from cold is counted separately, once per trip: it is a single cycle, but a very large one.

### 4. Damage

How many cycles of a given kind can the module survive? The formula comes from fitting a large set of power cycling tests (Bayerer et al., 2008):

$$N_f = K \cdot (\Delta T_j)^{\beta_1} \cdot \exp\left(\frac{\beta_2}{T_{j,max}}\right) \cdot t_{on}^{\beta_3}$$

- $\beta_1 = -3.483$: larger swings do much more damage (**Coffin-Manson**);
- $\beta_2 = 1917\text{ K}$: so do higher temperatures (**Arrhenius**, with $T_{j,max}$ in kelvin);
- $\beta_3 = -0.438$: and so does staying hot for longer;
- $K$ depends on the technology and is set by a reference test.

The exponent $\beta_1$ is the number to remember. A 100 K swing is 3.3 times larger than a 30 K one, but it does about **66 times** the damage.

Then **Miner's rule** adds everything up. If a module survives $N_f$ cycles of one kind, each of them uses $1/N_f$ of its life:

$$D = \sum_{i} \frac{1}{N_{f,i}}$$

When $D$ reaches 1, the model predicts a failure.

### 5. From the lab to the road

Nobody can wait years to see a module fail, so in the lab it is pushed through harsher cycles than it will ever see in a car. The ratio between the two lifetimes is the **acceleration factor**:

$$AF = \left(\frac{\Delta T_{field}}{\Delta T_{test}}\right)^{\beta_1} \cdot \exp\left[\beta_2 \left(\frac{1}{T_{max,field}} - \frac{1}{T_{max,test}}\right)\right] \cdot \left(\frac{t_{on,field}}{t_{on,test}}\right)^{\beta_3}$$

For example, if the test swings by 100 K and the car by 60 K, the swing alone makes the module last about **6 times longer** in the car than in the test. This is how a few weeks in the lab, following the ECPE AQG 324 guideline, can say something about years on the road.

## Example: three drives

Three made-up drives, ten minutes each, on the same module (Infineon FS03MR12A6MA1B, 1200 V, 310 A) with coolant at 25 °C: city, highway and track.

{{< gallery-image
    src="/images/projects/sic_lifetime_overview.png"
    title="Junction temperature and wear rate"
    caption="Chip temperature over one lap, and how fast each drive wears the module out." >}}

On average the highway is as hot as the track, about 111 °C. Yet the track wears the module out about **30 times faster** than the highway, and 36 times faster than the city. The difference is in the swings: they stay below 30 K on the highway and reach almost 80 K on track. **What counts is how much the temperature moves, not how high it sits.**

{{< gallery-image
    src="/images/projects/sic_swing_vs_life.png"
    title="Bigger temperature swings, shorter life"
    caption="Each dot is one cycle: the larger its swing, the fewer of them the module survives." >}}

Going from a 40 K swing to a 50 K one is enough to cut the number of cycles the module survives by more than half.

{{< gallery-image
    src="/images/projects/sic_damage_by_cycle.png"
    title="Cycles vs damage"
    caption="Share of the cycles against share of the damage, for each drive." >}}

Most cycles are small and do almost nothing. On track, the swings above 50 K are about a quarter of the cycles and 91% of the damage. The highway is a different story: three quarters of its damage comes from a single cycle, the warm-up from the cold coolant at the start of each one-hour trip.

The parameters, all public:

| Parameter | Value |
|---|---|
| Thermal resistance, junction to case | 0.10 K/W, split over 4 layers |
| E_on / E_off | 19.48 / 17.61 mJ at 25 °C, 19.85 / 17.95 at 125 °C, 20.16 / 18.21 at 150 °C |
| R_DS,on | 2.75 mΩ at 25 °C, 4.00 at 125 °C, 4.55 at 150 °C |
| Reference test | ΔT = 100 K, T_max = 150 °C, t_on = 1 s, N_f = 1000 cycles |
| Trips | 1 hour each, one cold start per trip |

One caution: the 1000 cycles of the reference test are a round number I picked for the demonstration. The lifetime in hours scales directly with it, so don't read it as the life of a real car. The comparison between the drives does not depend on it.

## Try it

```bash
git clone https://github.com/matteototaro/sic-thermal-lifetime.git
cd sic-thermal-lifetime
pip install .
thermal-lifetime                              # the three drives above
thermal-lifetime --profile my_drive.csv       # your own: Time_s, Speed_RPM, Torque_Nm, V_DC_V
```

Each drive takes a few seconds. You get the lifetime table, a plot, and a file with every cycle that was counted. If some rows of your file can't be read, they are skipped and listed.

## References

- ECPE AQG 324 - Qualification of Automotive Electronic Components
- Infineon FS03MR12A6MA1B Datasheet - 1200V 310A SiC Power Module
- ASTM E1049-85 - Standard Practices for Cycle Counting in Fatigue Analysis
- Bayerer, R., Herrmann, T., Licht, T., Lutz, J., & Feller, M. (2008) - "Model for Power Cycling lifetime of IGBT Modules - various factors influencing lifetime", 5th International Conference on Integrated Power Electronics Systems (CIPS), Nuremberg, Germany, pp. 1-6
- Miner (1945) - Cumulative Damage in Fatigue, Journal of Applied Mechanics
- IEC 60749-34 - Power Cycling Test to Failure for Power Semiconductor Devices
- Held, M., et al. (1997) - "Fast power cycling test of IGBT modules in traction application", LESIT Project
- Norris-Landzberg (Norris & Landzberg acceleration factors / AF formulation)
