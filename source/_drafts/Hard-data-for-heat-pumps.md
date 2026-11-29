---
title: Hard data for heat pumps
tags:
  - stem
categories:
  - home-automation
---


A massive proportion of UK carbon emissions are from heating our homes[^1] - so I decided to do the right thing and consider a heat pump to replace our domestic gas boiler. Heat pumps use electricity to take tiny amounts of heat from the outside air, and scavenge enough to actually heat your house. No more gas. And (if your electricity is sustainably sourced) then much reduced carbon emission.

My energy supplier, Octopus, were on a mission to roll out heat pumps and had offered me a survey. Hurrah! But then they told me I couldn't have one. Booo!

Most people might have left it there. Instead, I set about a year of data collecting and number crunching, so that I could do my own maths...

# Why Octopus said "no"

After they made a very detailed survey of my house, measuring every room, their calculations said that I needed a 15kW capacity heat pump. This means that by their calculations, my house is losing 15kW of heat power to the outside world on a cold winter's day.

If "15kW" doesn't make sense to you yet, don't worry. Just know that 15kW is a _huge_ amount of heating, and too big for Octopus's largest heat pump to cope with. So they said I couldn't have one, and (incredibly promptly to their credit) refunded me my survey fee.

# Why I knew their maths was amiss

I have our gas meter linked in to my home automation, so have a complete record of gas usage figures for every 30 seconds over the last 4 years. If I pick a really cold January day in the past, when the heating has been on full, here's my gas usage:

![Graph showing winter gas at 8kW](gas-usage.png)

Other than the odd spike in the data, it shows in the worst-case we put 8kW of heat into the house. But Octopus calculated 15kW of heat would be escaping the house. Without bandying-around any laws of thermodynamics, it's obvious that we can't be creating energy from nothing. If 8 is what's going in, then at most 8 is escaping to the outside.

But this was just a quick reckoning using one day of data. Admittedly a worst-case day, but still a very small sample. How could I use some hard data to properly prove this? How can I prove Octopus wrong? As Mark Watney would say in The Martian: "I'm gonna have to science the shizz out of this"

# Setting our hypotheses

There are at least two ways that Octopus could have over-calculated my energy use. I need to do some science on each.

### 1. I'm running the house colder than they expect.

This is partly true, because currently we only heat the parts of the house that we're using at that time. Like only heating bedrooms during the evening, and letting the overall temperature drop during the daytime if we're out at work. Heat pumps don't work so well with that approach because they can't rapidly heat a room, so you need to have a higher baseline temperature.

I can answer this by simulating what _would_ happen if I had higher temperatures in each room consistently, by building a physics model for it.

### 2. The house is better insulated than they expect.

This is definitely true, because (at time of writing) Octopus _seems_ to use a simplification of grouping all houses into either:
- built in 2001 onwards, or
- anything before 2000

...and assume an average insulation based on which group you're in. My house built in 1999 has an insulation rating that's around 80% as good as the latest UK building regulations. But Octopus lump me in with the same calculation as for Victorian buildings that lose 4x as much heat. And heat loss _is_ your energy cost.

I had a thought, though.

I can determine a more accurate insulation level by measuring how fast each room heats up and cools down for an amount of heat input, and fitting a mathematical model to it.

# STEM to the rescue

![Picture of a smart heating thermostat on a wall](thermostat.png)

I'm a big advocate of STEM for getting people excited about the world around them - bringing different skills together to solve interesting problems. In our case:

- **S**cience. Mostly some basic physics, like the fact that heat moves from a hot place to a colder one. And this happens faster when the temperature difference is greater - so you lose more heat from the house when it's colder outside. This is intuitively true, right? For your gas bill, cold days cost more.

- **T**echnology. We can use readily-available home automation tech to record the room temperatures.

- **E**ngineering. In this case, software engineering. We can write some computer programs to collect and process the data, and run simulations on them.

- **M**aths. Maths is everywhere! We'll use it for our simulations.

This is what we're going to do:

![Diagram showing approach to models](heat_pump_simple_diagram.svg)

1. Create a theoretical model of the house, with the room dimensions, assumed insulation values, radiator sizes, and some maths to work out the heating required.
2. Create an empirical model of the house and its thermal losses, by recording real data on the room heating over several months.
3. Combine the above to produce an accurate simulation of what amount of heat pump energy would heat the house.

# Science: the theoretical physics model

I found an amazing open-source project called **HeatLossJS**[^2] which implements a physics simulation for heat loss in a building. This is likely similar to the software Octopus used when they surveyed my house.

You enter lots of details about room sizes, radiators, building insulation, and then get answers about how much heat power (now we're back to kW again) you'll need. It's very comprehensive:

![HeatLossJS web application showing parameters and heat calculation](heatlossjs.png)

You can see though, this is very easy to get _wrong_. If you put in the wrong insulation ratings "U-value", either by using an assumed Victorian-era figure (Octopus!) or by guessing from UK building regulations (me) then the numbers will be all over the place.

Here's why it's important:

| | Older house | Modern house |
|-|-|-|
| Insulation value (lower is better) | 2.4 | 0.2 |
| Heat power needed (yearly average) | 4 kW | 0.36 kW |
| Yearly heating cost | £2,400 | £200 |

How can we make sure our parameters are right? Well, we can take measurements of the real heat performance of the house, and use those to "tune" the physics model until it matches reality. This is called developing an _empirical_ model. Let's do that.

# Technology: the empirical model

To find out how heat is being gained and lost for each room in the house, we need to take some measurements. I have some smart home tech that's useful here:

- Gas smart-meter. I have a smart In-Home Display from Hildebrand[^3] that sends a gas usage reading to my Home Assistant software every 30 seconds. This tells me the whole gas use for the house, but I need it calculated per-room. Which leads on to...
- Radiator smart valves. I can monitor how much hot water is being let into each radiator, from 0% to 100%, because they have smart TRVs from Tado[^4] which are integrated into Home Assistant. TRV positions are crude, but if combined with the gas input we can still use it.
- Room smart thermostats. Each room has wall-mounted thermostats, also Tado, which means that Home Assistant is recording the room temperatures. This is needed for telling how fast the rooms heat up. But also, less obviously, calculating the heat produced (i.e. gas used) by radiators needs the temperature difference between the radiator and the room's current air temperature. This corrects the basic ΔT50 rating into real emitted heat power (you can look that up elsewhere)

So I recorded heating and temperature for every room, every minute, for a year. Along with the gas power every 30 seconds. That's 9 rooms × 2 sensors × 1440 minutes per day × 365 days = _9 million points of real data._

# Engineering (software)

(If this is getting a bit heavy now, just skip to the next heading.)

To bring this all together, I've built a computer program called **HeatPlan** that has:

- A theoretical model, based on the open-source HeatLossJS project.
- An empirical model, which takes those 9 million datapoints and "fits" a mathematical model to them.
- An algorithm that iteratively tweaks the theoretical model parameters until it matches the empirical model.
- A simulator, which plays a whole year of weather through the tuned model.
- And for fun, a feature enabling me to control the whole setup using AI. In my case, Claude.

Important to stress that AI isn't doing the computation or the algorithm. I'm just using it as a convenient way to run the program and interpret the results.

# Back to the meter

A model is fine, but we need tie it back to an absolute truth: gas meter itself. From December 2025 to February 2026 it averaged about 87 kWh per day. A few of those are for hot water, but most is heating - and my old energy bills agreed.

I extended my own HeatPlan software so it fitted all the rooms' heating and cooling together, anchored to that meter reading, to tune my model. The answer: for every degree warmer it is inside than outside, the house leaks about 310-320 Watts.

So on a frosty day, when it's 20 degrees warmer indoors than out, that's a bit over 6kW. Remember that number.

Combining all of this data with the theoretical and empiral models, I could then determine the insulation value for the house (quoted as "U-values" in the industry). My algorith min HeatPlan adjusted the model settings for each room until the losses total the real ones.

| Part of the house | U-value (lower is better) |
|-|-|
| External walls | 0.31 |
| Loft (fixed) | 0.16 |
| Sloping roof (fixed) | 0.35 |
| Ground floor | 0.53 |
| Windows (double glazed) | 2.79 |

Look at those walls. 0.31 is typical of Building Regulations from around 2005, and better than the 0.45 required when the house was built. A long way from the Victorian 2.4 in the table earlier. Hypothesis 2 is looking healthy.

# In plain English

Setting aside the maths and physics and using plain English: I now have a model of my house which correctly predicts the heating that's needed for each room, for a given outdoor temperature. So now I can ask it "what if?" questions.

First question: what if every room was kept properly warm, all the time? I used the standard temperatures that heat pump installers design to (21°C in living rooms, 18°C in bedrooms) and a chilly -3°C outside.

The answer is **6.4kW**.

That's hypothesis 1 dealt with. Even if we heat the whole house, it needs less than half of Octopus's 15kW.

# A second opinion

A year after the Octopus survey, I tried another company that's got a reputation for decent heat pump surveying. This gave me a table of their calculated heat loss for every room in my house - which I could then test against my own mathematical prediction of 6.4kW.

And the headline? They said it was possible to heat my house with a **7kW** heat pump. Which is what my model said too. Hurrah!

But we differed on _how_. They recommended no radiator changes at all, and instead just running the water hotter. That works, but as heat pumps are less efficient when making hotter water, it's a more expensive to run. They didn't give me any hard numbers on how much more expensive that would be, though.

Which got me wondering. Could I do some modelling, and see what the effect would be if I upgraded certain radiators?

# Leaky buckets

For asking lots of "what if" scenarios for real-work costs, I needed a "digital twin": a pretend version of my house that I can experiment on without anybody getting cold.

In my HeatPlan software, I added this feature as a _stock and flow_ simulation. If that's new to you, picture a leaky bucket:

- The **stock** is the water in the bucket. In our case, it's the heat stored in each room: the air, walls, floors and furniture.
- The **flows** are water poured in and water leaking out. Here that's heat arriving from the radiators, and heat escaping through walls, windows and draughts.

The water level is the room temperature. Pour in more than leaks out, and it rises. Pour in less, and it falls.

My house is seven leaky buckets, which also leak into each other through the internal walls. And some buckets are bigger than others. A big room full of concrete takes ages to warm up, but holds on to its heat for ages too.

# One hour at a time

Now we set time running. The simulator takes a year of real local weather[^5] (November 2025 to October 2026) and steps forward through it one hour at a time. All 8,760 of them. In every hour it goes around this loop:

{% mermaid %}
flowchart TD
    A["Outside temperature and room temperatures"] --> B["Heat leaking from each room"]
    B --> C["Heat each room is asking for"]
    C --> D["Water temperature the neediest radiator needs"]
    D --> E["Heat delivered, within the heat pump's limit"]
    E --> F["Electricity used, and what it cost"]
    E --> G["New room temperatures"]
    G -->|next hour| A
{% endmermaid %}

In words:

1. **What's leaking?** Using the tuned model, work out the heat each room is losing right now.
2. **What does each room want?** Replace what's leaking, plus a bit extra if it's below its target temperature (spread over three hours, so we don't ask for the impossible). Then knock off some free heat from people and appliances.
3. **How hot must the water be?** For each room, find the water temperature at which its radiators can deliver that much. The highest answer wins.
4. **Can the heat pump manage it?** If not, reduce the water temperature until it can.
5. **What did that cost?** Work out the electricity based on that heat pump's characteristics, and price it at that hour's tariff.
6. **Where did the rooms end up?** Update every temperature, and go round again.

Step 5 hides the crucial bit. A heat pump might give you 4 units of heat for every unit of electricity when making lukewarm water, but only 2.5 when making it hot. That ratio is called the "coefficient of performance" or COP. Cooler radiators mean cheaper heating.

Running this simulation for a year, here's the whole year in one picture. Don't worry about the detail: darker blue in the electricity panel means more power, and in the bottom panel green is efficient and red is less so.

![A year of simulated electricity use, water temperature and efficiency, hour by hour](year-carpet.png)

# What temperature do we actually want?

Earlier I used the heat pump installer's standard room temperatures, which follow UK MCS accreditation guidelines. They're a sensible starting point, but they aren't how we want to live. So from here on, my digital twin uses the temperatures I eventually settled on:

| Room | Installer standard | What I settled on |
|-|-|-|
| Downstairs | 21°C | 21°C |
| Upstairs lounge | 21°C | 21°C |
| Study | 21°C | 20°C |
| Bedroom | 18°C | 20°C |
| Small bedroom | 18°C | 19°C |
| Spare room | 18°C | 20°C |
| Stairs | 18°C | 17°C |

(How I settled on them is part of the story, so for now the stairs start out at 18°C.)

# The hungriest room

There's a catch. A house has one water temperature for all its radiators, and it has to be hot enough for the _neediest_ room. Every other room just turns its valve down.

My neediest room was downstairs, where the existing radiators would need water averaging 59.8°C on a -3°C day. Running the year like that, with no radiator changes, came to £1,670 in electricity. That's our starting line.

It's well known for heat pumps that adding more radiators can help get the heat out more easily, enabling a lower water temperature, and therefore less cost.

So which radiators should I change? There are hundreds of possibilities. With a digital twin you can try them all:

**Replace lots of them?** My full radiator plan gave the lowest water temperature. But it needs new pipework, so would be very expensive. Rejected.

**Upgrade a few small rooms?** I tried bigger radiators in some of the smaller rooms. Running cost saving: nothing. The downstairs was still demanding hot water, so the whole house still got hot water.

**Fix the hungriest room?** Adding just one new large radiator downstairs (about 2kW) dropped that room's requirement from 59.8°C to 47.8°C. It was by far the biggest win from any radiator: well over £200 a year.

One radiator!

# Whack-a-mole

But the house as a whole only dropped to 57.2°C. Because as soon as downstairs was happy, the stairs became the neediest room.

I could add a radiator on the stairs. Or... I could just have the stairs one degree cooler, at 17°C instead of 18°C. That took the house down to 52.1°C, for free.

# A couple of thousand winters

One simulated year answers one question. The real fun starts when you can run another. And another.

Change one thing, replay the same weather, and compare the totals. By the time I'd finished, I'd run about two thousand simulated years, in just a few minutes of using  HeatPlan.

By trying different permutations of radiator upgrades and target room temperatures, it let me establish the interrelationships in the data. I could stop asking "what does this setup cost?" and start asking "_why_ does it cost that?"

### Who's in charge?

Remember that the neediest room sets the water temperature for everyone. Which room is that? It turns out the answer depends on the weather.

![Which room sets the water temperature at each outside temperature, and how close the others are to taking over](room-in-charge.png)

The top graph shows how hot the water needs to be (the average temperature in the radiators), coloured by whichever room is in charge. In the middle graph, each line shows how many degrees warmer a room could be before it takes charge. Any line below zero is the current boss.

Three rooms take turns:

- **The stairs** when it's freezing, up to about 0°C outside.
- **The spare room** from about 1°C to 3°C.
- **Downstairs** from 4°C upwards.

Now look at the bottom graph. Most of my heat for the year is used when it's around 6°C outside. So the room in charge on the coldest day isn't the one in charge for most of the bill. Downstairs is.

### The price of a degree

Next, the question every household argues about: what does one more degree cost?

I took one room at a time, moved its target from three degrees cooler to four degrees warmer, and simulated a full year at every step. That's fifty years for one graph.

![Change in yearly cost as each room is set cooler or warmer, one room at a time](price-per-degree.png)

(A "K" on the graph is simply one degree of difference.)

The solid lines show what the simulation says it costs. The dashed lines show what you'd expect if you only paid for the extra heat. Where a solid line bends sharply upwards, that room has taken charge, and now the whole house is paying to run hotter.

Here's the price of the first extra degree in each room, per year (give or take a pound of rounding):

| Room | One degree warmer | ...of which extra heat | ...of which lost efficiency |
|-|-|-|-|
| Downstairs | £134 | £60 | £74 |
| Spare room | £60 | £10 | £50 |
| Stairs | £34 | £20 | £13 |
| Bedroom | £18 | £19 | -£1 |
| Upstairs lounge | £15 | £20 | -£5 |
| Small bedroom | £7 | £9 | -£2 |
| Study | £7 | £8 | -£1 |

Look at the spare room. Only £10 of its £60 is heat for the spare room. The rest is the price of making _every_ radiator's water hotter.

Whereas in the study, turn it up. It barely matters.

(Yes, some of those efficiency figures are negative. Nudge up a room that isn't in charge, and the house as a whole gets very slightly more efficient.)

It works in reverse too, but not equally. A degree off downstairs saves about £100 a year. Turning the spare room down by three degrees saves barely £25.

### Where the money goes

Last one, for the keen. This splits the cost of that extra degree by the weather outside at the time.

![The yearly cost of one extra degree in each room, split by outside temperature into extra heat and lost efficiency](price-by-weather.png)

The grey bars are the extra heat. The coloured bars are the efficiency penalty. And the penalty only really piles up where a room is in charge, or close to it (the shaded areas). The "who's in charge" graph and the bill agree with each other.

# The warmer-is-cheaper surprise

My favourite result was in the bedrooms. Making two of them _warmer_ lowered the water temperature the house needed, from 53.7°C to 52.1°C, for about £2 a year. At 18°C they'd been quietly drawing heat through the internal walls from the stairs and spare room, which were the very rooms setting the water temperature. (This one relies on my internal wall figures, which I haven't tuned against real data, so I hold it a bit more loosely.)

You wouldn't find that one room at a time on the back of an envelope. You need all the buckets leaking into each other.

# Should we turn it down at night?

Everyone knows you save money by turning the heating down when you don't need it. So I tested it.

Our electricity tariff is 6.6p per kWh overnight and 34.95p in the day. I tried turning rooms down overnight or during the day, and I also tried the opposite: turning the whole house _up_ by one degree between 11:30pm and 5:30am.

The boost won. It stores cheap heat in the fabric of the house. The heat pump is actually a bit less efficient, because it's working harder overnight, but the electricity is so much cheaper that it doesn't matter: £1,401 a year became £1,161.

And turning it down? With a quick three-hour warm-up afterwards, my biggest setbacks pushed the bill up to nearly £2,000, because the heat pump has to run very hot to recover. Even with a gentle 24-hour recovery they didn't beat the boost.

A bigger boost of two degrees saved only another £37, so I stuck with one.

# So which heat pump?

Putting it all together. Every row uses my settled room temperatures (with the stairs at 18°C until the third row):

| Step (each adds to the one above) | Average radiator water temperature at -3°C | Cost per year |
|-|-|-|
| Heat pump with today's radiators | 59.8°C | £1,670 |
| One tall radiator downstairs | 57.2°C | £1,438 |
| Stairs at 17°C | 52.1°C | £1,401 |
| One degree overnight boost | 52.1°C | £1,161 |

That final design means the heat pump sends out water at about 55°C on the coldest design day. (why not 52.1? Because that's the average water temperature needed, so it has to start off at the heat pump a little bit warmer than that.)

And how much heat does the house need? With my settled temperatures, the house loses about 6.4kW at -3°C. Almost the same as with the installer's standard temperatures, because the warmer bedrooms and the cooler stairs and study nearly cancel out. Take off the free heat from people and appliances, and the heat pump has to supply about 6kW.

What if it gets colder? At -5°C it only just keeps up, with next to nothing to spare. But that's rare here: on average about 3 hours a year. I know this from my accurate historic data. (We also have 2kW of electric underfloor heating that we could use if there's extreme cold.)

So, an 8kW heat pump. Not 15.

# For the tech nerds

(Everyone else: you can start reading again at the next heading.)

Here's how my HeatPlan software fits together:

{% mermaid %}
flowchart TD
    DIMS["My tape measure<br/>Room dimensions, radiators,<br/>and which rooms adjoin which"] --> MODEL
    MODEL["Heat transfer model<br/>My .NET rebuild of HeatLossJS,<br/>including room-to-room heat"]
    DATA["Home Assistant<br/>A winter of room temperatures<br/>and gas meter readings"] --> TUNER
    TUNER["Tuning service<br/>Adjusts insulation and draughts<br/>until the model fits the readings"]
    MODEL <--> TUNER
    TUNER --> SIM
    KNOBS["Things to try<br/>Target temperatures, weather,<br/>heat pump efficiency curves,<br/>radiator upgrades, tariffs"] --> SIM
    SIM["Simulator<br/>The tuned model, stepped<br/>hour by hour"]
    SIM <--> API["REST API<br/>Azure Functions"]
    API <--> MCP["MCP server"]
    MCP <--> CLAUDE["Claude"]
    CLAUDE <--> ME["Me, asking<br/>'what if...?'"]
{% endmermaid %}

- **The model** is my own rebuild of HeatLossJS in .NET. It knows which rooms share walls, floors and ceilings, so heat can move between them.
- **The tuner** is a separate service. It fits all the rooms to the measured year of readings, then nudges the insulation values (U-values) and air change rates until the physics agrees.
- **The simulator** bundles up the tuned model, so I can change one thing at a time and replay the weather.
- **The API and MCP server** put the simulator within Claude's reach. MCP (Model Context Protocol) is a standard way of giving an AI tools to use.

That last part became my method for trying things out. I'd ask a question in plain English, Claude would set up the runs, HeatPlan would do the sums, and then I'd ask the next question.

# Being fair to Octopus

I admire the way Octopus go about things. They lead the field in being innovative - I can attest first-hand having attended their tech summit last year. They have a real desire to help us reduce carbon emissions. They've got nice open APIs so nerds like me can connect Home Assistant to them.

And when it comes to heat pumps, they're doing it at-scale. I reckon this means following an 80/20 rule: focus on the 80% that are easy to do, and get them done quickly. For the 20% where houses are a bit awkward - mine is one of them - it's not worth sacrificing the speed of the whole rollout. A quick, cautious rule of thumb makes sense when you've got thousands of homes to get through.

I've only got one home to get through. So I _could_ afford to science the shizz out of it.

# Fancy a survey of your own?

I'd recommend both of the companies in this story. They each have their advantages.

**[Octopus Energy](https://octopus.energy/heat-pump-explore/)** are rolling out heat pumps at scale. If your house is one of the straightforward ones, they're a great place to start. And when mine wasn't, they refunded my survey fee incredibly promptly. If you switch to Octopus, use my referral link https://share.octopus.energy/bold-mink-613 and we'll both get £50.

**[Heat Geek](https://www.heatgeek.com/)** is how I booked my second survey, with one of their installers. I got a room-by-room table of heat loss, and a way to heat my slightly awkward house with a 7kW heat pump. If you'd like to try them, use my referral code **ODI4E0MA** to get £100 off your survey. (1st letter is an "oh", and the 5th is a "zero"). In the interests of fairness: I get £100 too, so we both win.

[^1]:https://www.nao.org.uk/reports/decarbonising-home-heating/?nab=0
[^2]:https://github.com/trystanlea/heatlossjs
[^3]:https://www.hildebrand.co.uk/products/ihd-cad
[^4]:https://www.tado.com/en-gb/products/radiators
[^5]:https://open-meteo.com
